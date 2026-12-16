package ir.tankhah.app;

import android.content.Context;
import android.content.SharedPreferences;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "TankhahWidget")
public class WidgetPlugin extends Plugin {

  private static final String PREFS = "tankhah_widget";

  @PluginMethod
  public void update(PluginCall call) {
    try {
      Context ctx = getContext();
      SharedPreferences sp = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
      SharedPreferences.Editor ed = sp.edit();
      ed.putString("remaining", call.getString("remaining", "—"));
      ed.putString("budget", call.getString("budget", "—"));
      ed.putString("spent", call.getString("spent", "—"));
      ed.apply();
      TankhahWidget.updateAll(ctx);
      JSObject res = new JSObject();
      res.put("ok", true);
      call.resolve(res);
    } catch (Exception e) {
      call.reject("به‌روزرسانی ویجت ممکن نشد: " + (e.getMessage() == null ? "خطای نامشخص" : e.getMessage()), e);
    }
  }
}
