package id.kampustask.personal;

import android.app.*;
import android.content.*;
import android.os.Build;
import android.graphics.*;
import android.net.Uri;
import java.time.*;
import java.util.*;
import org.json.*;

public class Alarm extends BroadcastReceiver {
    static final String ACTION="id.kampustask.personal.ALERT";
    static final int FLAGS=PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE;
    static SharedPreferences prefs(Context c){return c.getSharedPreferences("kampus",0);}
    static String read(Context c){return prefs(c).getString("db","");}
    static synchronized boolean save(Context c,String data){
        String before=read(c);
        if(before.equals(data))return true;
        if(!prefs(c).edit().putString("db",data).commit())return false;
        Archive.changed(c,before);
        TodayWidget.update(c);
        NotificationManager nm=c.getSystemService(NotificationManager.class);
        try{
            Set<String> active=new HashSet<>();
            for(Agenda.Event e:Agenda.events(data,System.currentTimeMillis(),ZoneId.systemDefault()))active.add(e.id);
            for(android.service.notification.StatusBarNotification n:nm.getActiveNotifications())
                if(!active.contains(n.getTag()))nm.cancel(n.getTag(),n.getId());
        }catch(Exception ignored){}
        sync(c);
        return true;
    }
    static void channels(Context c){
        for(int i=0;i<5;i++){
            NotificationChannel ch=new NotificationChannel("agenda"+i,Agenda.LABELS[i],NotificationManager.IMPORTANCE_HIGH);
            ch.setShowBadge(true);
            c.getSystemService(NotificationManager.class).createNotificationChannel(ch);
        }
    }
    static boolean exact(Context c){return Build.VERSION.SDK_INT<31||c.getSystemService(AlarmManager.class).canScheduleExactAlarms();}
    static synchronized void sync(Context c){
        AlarmManager m=c.getSystemService(AlarmManager.class);
        PendingIntent pi=PendingIntent.getBroadcast(c,1,new Intent(c,Alarm.class).setAction(ACTION),FLAGS);
        long now=System.currentTimeMillis(),due=prefs(c).getLong("next",0),next=0;
        try{
            List<Agenda.Event> events=read(c).isEmpty()?new ArrayList<>():Agenda.events(read(c),now,ZoneId.systemDefault());
            Map<String,Agenda.Event> byId=new HashMap<>();
            for(Agenda.Event e:events)byId.put(e.id,e);
            SharedPreferences later=c.getSharedPreferences("later",0);
            for(String id:later.getAll().keySet()){
                if(id.contains(":"))continue;
                Agenda.Event original=byId.get(id);
                long stamp=later.getLong(id,0);
                if(original!=null && stamp>now-3600000L){
                    Agenda.Event copy=new Agenda.Event(id,original.title,later.getString("detail:"+id,original.detail),stamp,original.type);
                    copy.start=later.getLong("start:"+id,original.start);
                    events.add(copy);
                }
                if(original==null||stamp<=now)later.edit().remove(id).remove("detail:"+id).remove("start:"+id).apply();
            }
            events.sort(Comparator.comparingLong(x->x.at));
            for(Agenda.Event e:events){
                if(e.at>now){next=e.at;break;}
                if(due>0 && e.at>=due && now-e.at<=3600000L && now-e.start<900000L)post(c,e,now);
            }
            prefs(c).edit().putLong("next",next).commit();
            if(next==0){m.cancel(pi);return;}
            if(exact(c)){
                try{m.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,next,pi);return;}catch(SecurityException ignored){}
            }
            m.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,next,pi);
        }catch(Exception error){android.util.Log.e("KampusTask","Gagal menjadwalkan pengingat",error);}
    }
    static PendingIntent action(Context c,Agenda.Event e,String op){
        Intent i=new Intent(c,Alarm.class).setAction(op).setData(Uri.parse("kampus://event/"+e.id))
            .putExtra("id",e.id).putExtra("start",e.start).putExtra("detail",e.detail);
        return PendingIntent.getBroadcast(c,5,i,FLAGS);
    }
    public void onReceive(Context c,Intent it){
        channels(c);
        String id=it.getStringExtra("id");
        if(id!=null && !prefs(c).getBoolean("lock",false)){
            if("done".equals(it.getAction()))try{
                JSONObject db=new JSONObject(read(c));JSONArray tasks=db.getJSONArray("tasks");
                for(int i=0;i<tasks.length();i++){
                    JSONObject o=tasks.getJSONObject(i);
                    if(id.equals(o.optString("id"))){o.put("done",true);save(c,db.toString());break;}
                }
            }catch(Exception ignored){}
            if("later".equals(it.getAction()))c.getSharedPreferences("later",0).edit()
                .putLong(id,System.currentTimeMillis()+600000).putLong("start:"+id,it.getLongExtra("start",0))
                .putString("detail:"+id,it.getStringExtra("detail")).apply();
            c.getSystemService(NotificationManager.class).cancel(id,1);
        }
        sync(c);TodayWidget.update(c);
    }
    static void demo(Context c){
        try{
            JSONObject o=new JSONObject().put("title","Basis Data").put("room","Ruang B.204").put("end","11:40").put("id","preview");
            ZonedDateTime d=ZonedDateTime.now().plusMinutes(15);
            o.put("end",d.plusMinutes(100).format(java.time.format.DateTimeFormatter.ofPattern("HH:mm")));
            post(c,new Agenda.Event(o,1,d,15),System.currentTimeMillis());
        }catch(Exception ignored){}
    }
    static void post(Context c,Agenda.Event e,long now){
        NotificationManager manager=c.getSystemService(NotificationManager.class);
        if(!manager.areNotificationsEnabled())return;
        Intent open=new Intent(c,MainActivity.class).setData(Uri.parse("kampus://entry/"+e.id))
            .putExtra("entry",e.id).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent tap=PendingIntent.getActivity(c,0,open,FLAGS);
        long min=(e.start-now+59999)/60000;
        String time=min<=0?"Sekarang":min==1440?"Besok":min==4320?"3 hari lagi":min%60==0?min/60+" jam lagi":min+" menit lagi";
        Notification.Builder b=new Notification.Builder(c,"agenda"+e.type)
            .setSmallIcon(R.drawable.bell).setLargeIcon(BitmapFactory.decodeResource(c.getResources(),R.drawable.ic_book))
            .setColor(Agenda.COLORS[e.type]).setSubText((e.id.equals("preview")?"Contoh":Agenda.LABELS[e.type])+(min>0 && min<=120?"":" · "+time))
            .setContentTitle(e.title).setContentText(e.detail).setStyle(new Notification.BigTextStyle().bigText(e.detail))
            .setCategory(Notification.CATEGORY_REMINDER).setVisibility(Notification.VISIBILITY_PRIVATE)
            .setAutoCancel(true).setContentIntent(tap).setTimeoutAfter(Math.min(14400000L,Math.max(900000L,e.start-now+900000L)));
        if(min>0 && min<=120)b.setWhen(e.start).setUsesChronometer(true).setChronometerCountDown(true).setShowWhen(true);
        if(prefs(c).getBoolean("lock",false)){
            b.setContentTitle("KampusTask").setContentText("Buka kunci untuk melihat detail").setStyle(null);
        }else if(!e.id.equals("preview") && e.type<3){
            if(e.type==0)b.addAction(new Notification.Action.Builder((android.graphics.drawable.Icon)null,"Selesai",action(c,e,"done")).build());
            b.addAction(new Notification.Action.Builder((android.graphics.drawable.Icon)null,"Tunda 10 menit",action(c,e,"later")).build());
        }
        try{manager.notify(e.id,1,b.build());}catch(SecurityException ignored){}
    }
}
