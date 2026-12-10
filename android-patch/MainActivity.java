package com.pdfeditor.app;

import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Bundle;
import android.provider.OpenableColumns;
import android.webkit.JavascriptInterface;
import com.getcapacitor.BridgeActivity;
import org.json.JSONObject;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;

/**
 * Lets Android hand a tapped PDF ("Open with" / default app / Share) to the web editor.
 * The PDF is copied into the app cache and described in `pendingJson`; the page collects it with
 * AndroidIntent.take(), so it also works when the page is still loading (cold start).
 */
public class MainActivity extends BridgeActivity {
  private volatile String pendingJson = null;

  public class IntentBridge {
    @JavascriptInterface
    public String take() { String j = pendingJson; pendingJson = null; return j; }
  }

  @Override
  protected void onCreate(Bundle savedInstanceState) {
    super.onCreate(savedInstanceState);
    if (getBridge() != null && getBridge().getWebView() != null) {
      getBridge().getWebView().addJavascriptInterface(new IntentBridge(), "AndroidIntent");
    }
    handleIntent(getIntent());
  }

  @Override
  protected void onNewIntent(Intent intent) {
    super.onNewIntent(intent);
    setIntent(intent);
    handleIntent(intent);
  }

  private void handleIntent(Intent intent) {
    if (intent == null) return;
    String action = intent.getAction();
    Uri uri = null;
    if (Intent.ACTION_VIEW.equals(action)) uri = intent.getData();
    else if (Intent.ACTION_SEND.equals(action)) uri = (Uri) intent.getParcelableExtra(Intent.EXTRA_STREAM);
    if (uri == null) return;
    // mark as handled so a rotation / recreate does not open it again
    intent.setAction(Intent.ACTION_MAIN);
    intent.setData(null);
    final Uri src = uri;
    new Thread(new Runnable() {
      @Override public void run() { copyAndDispatch(src); }
    }).start();
  }

  private String displayName(Uri uri) {
    String name = null;
    try (Cursor c = getContentResolver().query(uri, null, null, null, null)) {
      if (c != null && c.moveToFirst()) {
        int i = c.getColumnIndex(OpenableColumns.DISPLAY_NAME);
        if (i >= 0) name = c.getString(i);
      }
    } catch (Exception e) { /* ignore */ }
    if (name == null || name.isEmpty()) name = uri.getLastPathSegment();
    if (name == null || name.isEmpty()) name = "document.pdf";
    if (!name.toLowerCase().endsWith(".pdf")) name = name + ".pdf";
    return name;
  }

  private void copyAndDispatch(Uri uri) {
    try {
      File dir = getCacheDir();
      File[] old = dir.listFiles();
      if (old != null) for (File f : old) if (f.getName().startsWith("open_") && f.getName().endsWith(".pdf")) f.delete();
      final long id = System.currentTimeMillis();
      File out = new File(dir, "open_" + id + ".pdf");
      try (InputStream in = getContentResolver().openInputStream(uri);
           FileOutputStream os = new FileOutputStream(out)) {
        byte[] buf = new byte[65536];
        int n;
        while ((n = in.read(buf)) > 0) os.write(buf, 0, n);
      }
      JSONObject o = new JSONObject();
      o.put("id", id);
      o.put("name", displayName(uri));
      o.put("path", out.getAbsolutePath());
      pendingJson = o.toString();
      // If the page is already running, tell it now; otherwise it collects the file itself when it starts.
      final String js = "if(window.__openIntentPdf)window.__openIntentPdf();";
      final int[] delays = {0, 600, 1500, 3000};
      for (final int d : delays) {
        runOnUiThread(new Runnable() {
          @Override public void run() {
            if (getBridge() == null || getBridge().getWebView() == null) return;
            getBridge().getWebView().postDelayed(new Runnable() {
              @Override public void run() { getBridge().getWebView().evaluateJavascript(js, null); }
            }, d);
          }
        });
      }
    } catch (Exception e) { /* could not read the file */ }
  }
}
