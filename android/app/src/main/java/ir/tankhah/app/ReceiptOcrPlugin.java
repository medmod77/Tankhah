package ir.tankhah.app;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.os.Handler;
import android.os.Looper;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.googlecode.tesseract.android.TessBaseAPI;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "ReceiptOcr")
public class ReceiptOcrPlugin extends Plugin {

    private static final String LANG = "fas+eng";
    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private TessBaseAPI tess;
    private boolean initialized = false;

    @PluginMethod
    public void recognize(PluginCall call) {
        String dataUrl = call.getString("dataUrl");
        if (dataUrl == null || dataUrl.isEmpty()) {
            call.reject("عکسی برای خواندن ارسال نشد.");
            return;
        }
        executor.execute(() -> {
            Bitmap bitmap = null;
            try {
                String base64 = dataUrl;
                int comma = base64.indexOf(',');
                if (base64.startsWith("data:") && comma >= 0) {
                    base64 = base64.substring(comma + 1);
                }
                byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
                bitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.length);
                if (bitmap == null) {
                    throw new IllegalArgumentException("خواندن فایل عکس ممکن نشد.");
                }
                if (!ensureEngine()) {
                    throw new IllegalStateException("موتور خواندن متن آماده نشد.");
                }
                tess.setPageSegMode(TessBaseAPI.PageSegMode.PSM_AUTO);
                tess.setImage(bitmap);
                String text = tess.getUTF8Text();
                JSObject result = new JSObject();
                result.put("text", text == null ? "" : text);
                mainHandler.post(() -> call.resolve(result));
            } catch (Exception e) {
                String message = e.getMessage() != null ? e.getMessage() : "خواندن متن عکس ممکن نشد.";
                mainHandler.post(() -> call.reject("خواندن متن عکس ممکن نشد: " + message, e));
            } finally {
                if (bitmap != null && !bitmap.isRecycled()) {
                    try {
                        bitmap.recycle();
                    } catch (Exception ignored) {
                        // ignore
                    }
                }
            }
        });
    }

    private boolean ensureEngine() throws IOException {
        if (initialized && tess != null) {
            return true;
        }
        File dataRoot = new File(getContext().getFilesDir(), "tesseract");
        File tessData = new File(dataRoot, "tessdata");
        if (!tessData.exists() && !tessData.mkdirs()) {
            throw new IOException("ساخت پوشه زبان ممکن نشد.");
        }
        String[] files = getContext().getAssets().list("tessdata");
        if (files != null) {
            for (String name : files) {
                if (!name.endsWith(".traineddata")) {
                    continue;
                }
                File dest = new File(tessData, name);
                if (dest.exists() && dest.length() > 0) {
                    continue;
                }
                try (InputStream in = getContext().getAssets().open("tessdata/" + name);
                     FileOutputStream out = new FileOutputStream(dest)) {
                    byte[] buffer = new byte[16384];
                    int read;
                    while ((read = in.read(buffer)) > 0) {
                        out.write(buffer, 0, read);
                    }
                }
            }
        }
        TessBaseAPI api = new TessBaseAPI();
        boolean ok = api.init(dataRoot.getAbsolutePath(), LANG);
        if (!ok) {
            ok = api.init(dataRoot.getAbsolutePath(), "fas");
        }
        if (!ok) {
            api.recycle();
            return false;
        }
        tess = api;
        initialized = true;
        return true;
    }

    @Override
    protected void handleOnDestroy() {
        executor.execute(() -> {
            if (tess != null) {
                try {
                    tess.recycle();
                } catch (Exception ignored) {
                    // ignore
                }
                tess = null;
                initialized = false;
            }
        });
        executor.shutdown();
        super.handleOnDestroy();
    }
}
