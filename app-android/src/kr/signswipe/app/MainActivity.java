package kr.signswipe.app;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.provider.MediaStore;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.graphics.BitmapFactory;
import android.graphics.Rect;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.Text;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.korean.KoreanTextRecognizerOptions;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.File;
import java.io.FileOutputStream;

/* SignSwipe as an Android app: the same prototype page (design/SignSwipe_prototype.html), its photos and voice files
   ship in assets/ and run in a full-screen WebView. */
public class MainActivity extends Activity {
    private static final int PICK = 1, SHOOT = 2;
    private static final String APP_HOST = "appassets.androidplatform.net";   // reserved for app-local content
    private WebView web;
    private ValueCallback<Uri[]> pending;
    private Uri shotUri;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        if (saved != null && saved.getString("shotUri") != null) shotUri = Uri.parse(saved.getString("shotUri"));
        getWindow().setStatusBarColor(Color.parseColor("#0e0d0c"));
        getWindow().setNavigationBarColor(Color.parseColor("#0e0d0c"));
        WebView.setWebContentsDebuggingEnabled(true);   // test build: lets the PC inspect the page (chrome://inspect)
        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#0e0d0c"));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);                    // progress, saved cards, settings (localStorage)
        s.setMediaPlaybackRequiresUserGesture(false);    // pronunciation plays when the answer opens
        web.addJavascriptInterface(new Ocr(), "SignSwipeApp");   // the page calls SignSwipeApp.recognize(jpegBase64, id)
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (pending != null) pending.onReceiveValue(null);
                pending = cb;
                try {
                    if (p.isCaptureEnabled()) {
                        Intent cam = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
                        shotUri = newGalleryPhoto();   // full-size photo goes here; null = only the small preview comes back
                        if (shotUri != null) cam.putExtra(MediaStore.EXTRA_OUTPUT, shotUri).addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
                        startActivityForResult(cam, SHOOT);
                    }
                    else startActivityForResult(new Intent(Intent.ACTION_GET_CONTENT).setType("image/*").addCategory(Intent.CATEGORY_OPENABLE), PICK);
                } catch (Exception e) { pending = null; return false; }
                return true;
            }
        });
        // The app's files are served from an https address inside the app, not file://: a file:// page can't show
        // photos picked from the album (blob: URLs fail there). Requests to APP never leave the phone.
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (!APP_HOST.equals(u.getHost())) return null;   // fonts etc. load normally
                String path = u.getPath().substring(1);
                if (path.isEmpty()) path = "index.html";
                String type = path.endsWith(".html") ? "text/html" : path.endsWith(".jpg") ? "image/jpeg" : path.endsWith(".mp3") ? "audio/mpeg" : "application/octet-stream";
                try { return new WebResourceResponse(type, path.endsWith(".html") ? "utf-8" : null, getAssets().open(path)); }
                catch (Exception e) { return new WebResourceResponse("text/plain", "utf-8", 404, "Not found", null, null); }
            }
        });
        if (saved != null) web.restoreState(saved);
        else web.loadUrl("https://" + APP_HOST + "/index.html");
        setContentView(web);
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        if (pending == null) return;
        Uri[] out = null;
        if (req == SHOOT && shotUri != null) {   // the camera wrote the full photo into the gallery entry we made
            if (res == RESULT_OK) out = new Uri[]{shotUri};
            else try { getContentResolver().delete(shotUri, null, null); } catch (Exception e) {}   // cancelled: no empty photo left in the gallery
            shotUri = null;
        } else if (res == RESULT_OK && data != null) {
            if (req == PICK && data.getData() != null) out = new Uri[]{data.getData()};
            // fallback when no gallery entry could be made: the camera hands back only a small preview bitmap
            if (req == SHOOT && data.getExtras() != null && data.getExtras().get("data") instanceof Bitmap) {
                try {
                    File f = new File(getCacheDir(), "shot.jpg");
                    try (FileOutputStream o = new FileOutputStream(f)) { ((Bitmap) data.getExtras().get("data")).compress(Bitmap.CompressFormat.JPEG, 92, o); }
                    out = new Uri[]{Uri.fromFile(f)};
                } catch (Exception e) { out = null; }
            }
        }
        pending.onReceiveValue(out);
        pending = null;
    }

    /* Back: close what is open in the app (Escape does that); on the home screen leave the app */
    @Override
    public void onBackPressed() {
        web.evaluateJavascript("(route==='home'||route==='onboarding')&&!document.getElementById('layer').innerHTML", new ValueCallback<String>() {
            @Override public void onReceiveValue(String v) {   // a class, not a lambda: android.jar has no LambdaMetafactory for javac
                if ("true".equals(v)) finish();
                else web.evaluateJavascript("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));void 0", null);
            }
        });
    }

    /* Reads Korean on a sign photo on the phone (ML Kit, bundled model, offline).
       Answers window.__ocrDone(id, '[{"text":"출구","box":[l,t,r,b]}, …]') with one entry per text line, in the photo's pixels. */
    private final TextRecognizer reader = TextRecognition.getClient(new KoreanTextRecognizerOptions.Builder().build());
    private class Ocr {
        @JavascriptInterface
        public void recognize(String jpegBase64, final String id) {
            final String safeId = id.replaceAll("[^A-Za-z0-9]", "");   // the id goes back into a JS call
            try {
                byte[] b = Base64.decode(jpegBase64, Base64.DEFAULT);
                reader.process(InputImage.fromBitmap(BitmapFactory.decodeByteArray(b, 0, b.length), 0))
                    .addOnSuccessListener(t -> reply(safeId, lines(t)))
                    .addOnFailureListener(e -> reply(safeId, "[]"));
            } catch (Exception e) { reply(safeId, "[]"); }
        }
    }
    private static String lines(Text t) {
        JSONArray out = new JSONArray();
        try {
            for (Text.TextBlock blk : t.getTextBlocks()) for (Text.Line ln : blk.getLines()) {
                Rect r = ln.getBoundingBox(); if (r == null) continue;
                out.put(new JSONObject().put("text", ln.getText()).put("conf", ln.getConfidence())
                    .put("box", new JSONArray().put(r.left).put(r.top).put(r.right).put(r.bottom)));
            }
        } catch (Exception e) {}
        return out.toString();
    }
    private void reply(String id, String json) {
        runOnUiThread(() -> web.evaluateJavascript("window.__ocrDone&&__ocrDone('" + id + "'," + JSONObject.quote(json) + ")", null));
    }

    /* A new photo entry in the gallery (Pictures/SignSwipe). Android 10+ allows this without a storage permission. */
    private Uri newGalleryPhoto() {
        try {
            android.content.ContentValues v = new android.content.ContentValues();
            v.put(MediaStore.Images.Media.DISPLAY_NAME, "signswipe_" + System.currentTimeMillis() + ".jpg");
            v.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
            if (android.os.Build.VERSION.SDK_INT >= 29) v.put(MediaStore.Images.Media.RELATIVE_PATH, "Pictures/SignSwipe");
            return getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
        } catch (Exception e) { return null; }
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out); web.saveState(out);
        if (shotUri != null) out.putString("shotUri", shotUri.toString());   // the camera can outlive this activity
    }
}
