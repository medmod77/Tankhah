package ir.tankhah.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.view.View;
import android.widget.RemoteViews;

public class TankhahWidget extends AppWidgetProvider {

  private static final String PREFS = "tankhah_widget";

  public static void updateAll(Context ctx) {
    try {
      AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
      ComponentName cn = new ComponentName(ctx, TankhahWidget.class);
      int[] ids = mgr.getAppWidgetIds(cn);
      for (int id : ids) updateOne(ctx, mgr, id);
    } catch (Exception ignored) { /* ignore */ }
  }

  private static int parseIntSafe(String s) {
    try {
      return Integer.parseInt(String.valueOf(s).trim());
    } catch (Exception e) {
      return 0;
    }
  }

  private static void updateOne(Context ctx, AppWidgetManager mgr, int appWidgetId) {
    try {
      SharedPreferences sp = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
      RemoteViews views = new RemoteViews(ctx.getPackageName(), R.layout.widget_tankhah);
      views.setTextViewText(R.id.widget_remaining, sp.getString("remaining", "—"));
      views.setTextViewText(R.id.widget_budget, sp.getString("budget", "—"));
      views.setTextViewText(R.id.widget_spent, sp.getString("spent", "—"));
      views.setTextViewText(R.id.widget_percent, sp.getString("percentText", "—"));
      views.setTextViewText(R.id.widget_period, sp.getString("periodLabel", "دوره: ماه شمسی"));
      views.setTextViewText(R.id.widget_status, sp.getString("statusText", "—"));
      views.setTextViewText(R.id.widget_count, sp.getString("count", "۰"));
      views.setTextViewText(R.id.widget_pending, sp.getString("pending", "۰"));

      views.setTextViewText(R.id.widget_today, sp.getString("today", "۰"));

      int percent = parseIntSafe(sp.getString("percent", "0"));
      if (percent < 0) percent = 0;
      if (percent > 100) percent = 100;
      views.setProgressBar(R.id.widget_progress, 100, percent, false);

      boolean over = "1".equals(sp.getString("over", "0"));
      views.setTextColor(R.id.widget_status, Color.parseColor(over ? "#fecaca" : "#ccfbf1"));
      views.setTextColor(R.id.widget_remaining, Color.parseColor(over ? "#fecaca" : "#ffffff"));

      String lastTitle = sp.getString("lastTitle", "");
      views.setViewVisibility(R.id.widget_last_box, lastTitle.isEmpty() ? View.GONE : View.VISIBLE);
      views.setTextViewText(R.id.widget_last_title, lastTitle);
      views.setTextViewText(R.id.widget_last_price, sp.getString("lastPrice", ""));
      views.setTextViewText(R.id.widget_last_meta, sp.getString("lastMeta", ""));

      Intent intent = new Intent(ctx, MainActivity.class);
      intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
      PendingIntent pi = PendingIntent.getActivity(
        ctx, 0, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
      views.setOnClickPendingIntent(R.id.widget_root, pi);

      mgr.updateAppWidget(appWidgetId, views);
    } catch (Exception ignored) { /* ignore */ }
  }

  @Override
  public void onUpdate(Context ctx, AppWidgetManager mgr, int[] appWidgetIds) {
    for (int id : appWidgetIds) updateOne(ctx, mgr, id);
  }

  @Override
  public void onEnabled(Context ctx) {
    updateAll(ctx);
  }
}
