package ir.tankhah.app;

import android.Manifest;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import org.json.JSONObject;
import org.vosk.Model;
import org.vosk.Recognizer;
import org.vosk.android.RecognitionListener;
import org.vosk.android.SpeechService;
import org.vosk.android.StorageService;

@CapacitorPlugin(
    name = "OfflineSpeech",
    permissions = {
        @Permission(alias = "microphone", strings = { Manifest.permission.RECORD_AUDIO })
    }
)
public class OfflineSpeechPlugin extends Plugin {

    private Model model;
    private Recognizer recognizer;
    private SpeechService speechService;
    private boolean modelLoading = false;
    private boolean active = false;
    private String lastPartial = "";
    private String lastResult = "";

    @PluginMethod
    public void prepare(PluginCall call) {
        if (model != null) {
            JSObject r = new JSObject();
            r.put("ready", true);
            call.resolve(r);
            return;
        }
        if (modelLoading) {
            call.reject("مدل صوتی در حال آماده‌سازی است. لطفاً چند لحظه صبر کنید.");
            return;
        }
        modelLoading = true;
        try {
            StorageService.unpack(
                getContext(),
                "model-fa",
                "model",
                (m) -> {
                    model = m;
                    modelLoading = false;
                    JSObject r = new JSObject();
                    r.put("ready", true);
                    call.resolve(r);
                },
                (e) -> {
                    modelLoading = false;
                    call.reject("آماده‌سازی مدل صوتی ممکن نشد: " + e.getMessage(), e);
                }
            );
        } catch (Exception e) {
            modelLoading = false;
            call.reject("آماده‌سازی مدل صوتی ممکن نشد: " + e.getMessage(), e);
        }
    }

    @PluginMethod
    public void start(PluginCall call) {
        if (getPermissionState("microphone") != PermissionState.GRANTED) {
            requestPermissionForAlias("microphone", call, "micPermissionCallback");
            return;
        }
        startRecognition(call);
    }

    @PermissionCallback
    private void micPermissionCallback(PluginCall call) {
        if (getPermissionState("microphone") == PermissionState.GRANTED) {
            startRecognition(call);
        } else {
            call.reject("اجازه دسترسی به میکروفون داده نشد.");
        }
    }

    private void startRecognition(PluginCall call) {
        if (model == null) {
            call.reject("مدل صوتی آماده نیست. اول آن را آماده کنید.");
            return;
        }
        if (active) {
            call.reject("ضبط صدا از قبل فعال است.");
            return;
        }
        try {
            cleanupRecognizer();
            recognizer = new Recognizer(model, 16000.0f);
            speechService = new SpeechService(recognizer, 16000.0f);
            lastPartial = "";
            lastResult = "";
            active = true;
            boolean started = speechService.startListening(new RecognitionListener() {
                @Override
                public void onPartialResult(String hypothesis) {
                    String text = extract(hypothesis, "partial");
                    if (!text.isEmpty()) {
                        lastPartial = text;
                        JSObject data = new JSObject();
                        data.put("text", text);
                        notifyListeners("partial", data);
                    }
                }

                @Override
                public void onResult(String hypothesis) {
                    String text = extract(hypothesis, "text");
                    appendResult(text);
                }

                @Override
                public void onFinalResult(String hypothesis) {
                    String text = extract(hypothesis, "text");
                    appendResult(text);
                    if (lastResult.isEmpty()) {
                        lastResult = lastPartial;
                    }
                    active = false;
                    JSObject data = new JSObject();
                    data.put("text", lastResult);
                    notifyListeners("result", data);
                }

                @Override
                public void onError(Exception e) {
                    active = false;
                    JSObject data = new JSObject();
                    data.put("message", e != null && e.getMessage() != null ? e.getMessage() : "خطای ضبط صدا");
                    notifyListeners("error", data);
                }

                @Override
                public void onTimeout() {
                    // SpeechService after timeout emits final result itself.
                }
            });
            if (!started) {
                active = false;
                call.reject("شروع ضبط صدا ممکن نشد. میکروفون را بررسی کنید.");
                return;
            }
            JSObject r = new JSObject();
            r.put("started", true);
            call.resolve(r);
        } catch (Exception e) {
            active = false;
            call.reject("شروع ضبط صدا ممکن نشد: " + e.getMessage(), e);
        }
    }

    @PluginMethod
    public void stop(PluginCall call) {
        try {
            if (speechService != null) {
                speechService.stop();
            }
            JSObject r = new JSObject();
            r.put("stopped", true);
            call.resolve(r);
        } catch (Exception e) {
            call.reject("توقف ضبط صدا ممکن نشد: " + e.getMessage(), e);
        }
    }

    @PluginMethod
    public void cancel(PluginCall call) {
        try {
            active = false;
            if (speechService != null) {
                speechService.cancel();
            }
            call.resolve();
        } catch (Exception e) {
            call.reject(e.getMessage(), e);
        }
    }

    private void appendResult(String text) {
        if (text == null || text.isEmpty()) return;
        if (lastResult.isEmpty()) {
            lastResult = text;
        } else if (!lastResult.endsWith(text)) {
            lastResult = lastResult + " " + text;
        }
    }

    private static String extract(String json, String key) {
        if (json == null) return "";
        try {
            JSONObject obj = new JSONObject(json);
            String s = obj.optString(key, "");
            return s == null ? "" : s.trim();
        } catch (Exception e) {
            return "";
        }
    }

    private void cleanupRecognizer() {
        if (speechService != null) {
            try {
                speechService.shutdown();
            } catch (Exception e) {
                // ignore
            }
            speechService = null;
        }
        if (recognizer != null) {
            try {
                recognizer.close();
            } catch (Exception e) {
                // ignore
            }
            recognizer = null;
        }
    }

    @Override
    protected void handleOnDestroy() {
        active = false;
        cleanupRecognizer();
        if (model != null) {
            try {
                model.close();
            } catch (Exception e) {
                // ignore
            }
            model = null;
        }
        super.handleOnDestroy();
    }
}
