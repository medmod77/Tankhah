package ir.tankhah.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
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

  private static void updateOne(Context ctx, AppWidgetManager mgr, int appWidgetId) {
    try {
      SharedPreferences sp = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
      RemoteViews views = new RemoteViews(ctx.getPackageName(), R.layout.widget_tankhah);
      views.setTextViewText(R.id.widget_remaining, sp.getString("remaining", "—"));
      views.setTextViewText(R.id.widget_budget, sp.getString("budget", "—"));
      views.setTextViewText(R.id.widget_spent, sp.getString("spent", "—"));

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
