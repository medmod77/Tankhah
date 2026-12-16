package ir.tankhah.app;

import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "ReportPdf")
public class ReportPdfPlugin extends Plugin {

  private final Handler mainHandler = new Handler(Looper.getMainLooper());
  private WebView printWebView;

  @PluginMethod
  public void printHtml(PluginCall call) {
    String html = call.getString("html");
    String fileName = call.getString("fileName", "tankhah-report.pdf");
    if (html == null || html.trim().isEmpty()) {
      call.reject("محتوای گزارش خالی است.");
      return;
    }
    if (fileName == null || fileName.trim().isEmpty()) fileName = "tankhah-report.pdf";
    final String safeName = fileName.replaceAll("[^A-Za-z0-9._-]", "_");

    mainHandler.post(() -> {
      try {
        if (printWebView != null) {
          try { printWebView.destroy(); } catch (Exception ignored) { /* ignore */ }
          printWebView = null;
        }
        final WebView webView = new WebView(getContext());
        printWebView = webView;
        WebSettings ws = webView.getSettings();
        ws.setJavaScriptEnabled(false);
        ws.setBlockNetworkLoads(true);
        ws.setDefaultTextEncodingName("UTF-8");
        webView.setWebViewClient(new WebViewClient() {
          @Override
          public void onPageFinished(WebView view, String url) {
            try {
              PrintManager pm = (PrintManager) getContext().getSystemService(Context.PRINT_SERVICE);
              PrintAttributes attrs = new PrintAttributes.Builder()
                  .setMediaSize(PrintAttributes.MediaSize.ISO_A4)
                  .setResolution(new PrintAttributes.Resolution("tankhah", "tankhah", 300, 300))
                  .setMinMargins(PrintAttributes.Margins.NO_MARGINS)
                  .build();
              android.print.PrintDocumentAdapter adapter = view.createPrintDocumentAdapter(safeName);
              pm.print(safeName, adapter, attrs);
              JSObject res = new JSObject();
              res.put("printed", true);
              call.resolve(res);
              mainHandler.postDelayed(() -> {
                try { if (printWebView == webView) { webView.destroy(); printWebView = null; } }
                catch (Exception ignored) { /* ignore */ }
              }, 120000);
            } catch (Exception e) {
              call.reject("نمایش پنجره چاپ ممکن نشد: " + (e.getMessage() == null ? "خطای نامشخص" : e.getMessage()), e);
            }
          }
        });
        webView.loadDataWithBaseURL(null, html, "text/html", "UTF-8", null);
      } catch (Exception e) {
        call.reject("ساخت گزارش ممکن نشد: " + (e.getMessage() == null ? "خطای نامشخص" : e.getMessage()), e);
      }
    });
  }
}
