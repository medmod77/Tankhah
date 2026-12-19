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
      ed.putString("percent", call.getString("percent", "0"));
      ed.putString("percentText", call.getString("percentText", "—"));
      ed.putString("over", call.getString("over", "0"));
      ed.putString("count", call.getString("count", "۰"));
      ed.putString("pending", call.getString("pending", "۰"));
      ed.putString("today", call.getString("today", "۰"));
      ed.putString("periodLabel", call.getString("periodLabel", "دوره: ماه شمسی"));
      ed.putString("statusText", call.getString("statusText", "—"));
      ed.putString("lastTitle", call.getString("lastTitle", ""));
      ed.putString("lastPrice", call.getString("lastPrice", ""));
      ed.putString("lastMeta", call.getString("lastMeta", ""));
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
