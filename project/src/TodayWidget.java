package id.kampustask.personal;
import android.app.*;
import android.appwidget.*;
import android.content.*;
import android.widget.RemoteViews;
import java.time.*;
import java.time.format.*;
import java.util.*;
import org.json.*;
public class TodayWidget extends AppWidgetProvider {
    public void onUpdate(Context c,AppWidgetManager m,int[] ids){update(c);}
    static void update(Context c){
        try{
            AppWidgetManager m=AppWidgetManager.getInstance(c);
            ComponentName key=new ComponentName(c,TodayWidget.class);
            if(m.getAppWidgetIds(key).length==0)return;
            LocalDate d=LocalDate.now();
            RemoteViews v=new RemoteViews(c.getPackageName(),R.layout.today);
            v.setTextViewText(R.id.day,d.format(DateTimeFormatter.ofPattern("EEEE, d MMMM",new Locale("id","ID"))));
            String raw=Alarm.read(c);
            v.setTextViewText(R.id.events,Alarm.prefs(c).getBoolean("lock",false)?"Buka kunci untuk melihat agenda":raw.isEmpty()?"Tambahkan kelas atau tugas":Agenda.summary(new JSONObject(raw),d));
            v.setOnClickPendingIntent(R.id.panel,PendingIntent.getActivity(c,44,new Intent(c,MainActivity.class).putExtra("entry","_today"),Alarm.FLAGS));
            m.updateAppWidget(key,v);
        }catch(Exception ignored){}
    }
}
