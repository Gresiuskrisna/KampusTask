package id.kampustask.personal;

import java.time.*;
import java.time.temporal.TemporalAdjusters;
import java.time.format.DateTimeFormatter;
import java.util.*;
import org.json.*;

final class Agenda {
    static final String[] LISTS={"tasks","lessons","reminders"};
    static final String[] LABELS={"Tenggat tugas","Jadwal kuliah","Agenda pribadi","Pagi ini","Fokus"};
    static final int[] COLORS={0xffd26732,0xff3849ec,0xff008368,0xff6654c4,0xff00786a};
    static final class Event {
        String id,title,detail;
        int type;
        long start,at;
        Event(String key,String name,String body,long stamp,int category){
            id=key;title=name;detail=body;at=start=stamp;type=category;
        }
        Event(JSONObject o,int t,ZonedDateTime d,int lead){
            type=t; id=o.optString("id");title=o.optString("title");
            start=d.toInstant().toEpochMilli();
            at=start-lead*60000L;
            String location=o.optString("room","");
            detail=(t==0?"Kumpulkan ":t==1?"Kelas ":"Agenda ")+d.format(DateTimeFormatter.ofPattern("EEEE, d MMM '·' HH.mm",new Locale("id","ID")))+
              (t==1?"–"+o.optString("end").replace(':','.')+(location.isEmpty()?"":"  •  "+location):"");
        }
    }
    static List<Event> events(String data,long now,ZoneId zone)throws Exception{
        JSONObject db=new JSONObject(data);
        List<Event> list=new ArrayList<>();
        LocalDate today=Instant.ofEpochMilli(now).atZone(zone).toLocalDate();
        for(int t=0;t<LISTS.length;t++){
            JSONArray arr=db.optJSONArray(LISTS[t]);
            for(int j=0;arr!=null && j<arr.length();j++){
                JSONObject o=arr.getJSONObject(j);
                int lead=o.optInt("lead",-1);
                if(lead<0||o.optBoolean("done")||o.optBoolean("demo"))continue;
                if(t==1){
                    int weekday=o.getInt("day");
                    LocalDate d=today.with(TemporalAdjusters.nextOrSame(DayOfWeek.of(weekday==0?7:weekday)));
                    LocalTime start=LocalTime.parse(o.getString("start"));
                    for(int k=0;k<2;k++)list.add(new Event(o,t,d.plusWeeks(k).atTime(start).atZone(zone),lead));
                }else{
                    ZonedDateTime when=LocalDateTime.parse(o.getString("date")+"T"+o.getString("time")).atZone(zone);
                    list.add(new Event(o,t,when,lead));
                    if(t==0 && o.optBoolean("smart"))for(int extra:new int[]{4320,1440,120,0})
                        if(lead!=extra)list.add(new Event(o,t,when,extra));
                }
            }
        }
        JSONObject settings=db.optJSONObject("settings");
        if(settings!=null && settings.optBoolean("morning")){
            for(int i=0;i<=1;i++){
                LocalDate date=today.plusDays(i);
                list.add(new Event("_morning","Agenda hari ini",summary(db,date),date.atTime(7,0).atZone(zone).toInstant().toEpochMilli(),3));
            }
        }
        JSONObject focus=db.optJSONObject("focus");
        if(focus!=null && focus.optLong("end")>0)
            list.add(new Event("_focus","Sesi fokus selesai","Saatnya istirahat sebentar.",focus.optLong("end"),4));
        list.sort(Comparator.comparingLong(e->e.at));
        return list;
    }

    static String summary(JSONObject db,LocalDate date)throws Exception{
        String first="",due="";
        int count=0,classes=0,late=0;
        for(String k:LISTS){
            JSONArray a=db.optJSONArray(k);
            for(int i=0;a!=null&&i<a.length();i++){
                JSONObject o=a.getJSONObject(i);
                if(o.optBoolean("demo")||o.optBoolean("done"))continue;
                if(k.equals("tasks")&&o.optString("date").compareTo(date.toString())<0)late++;
                if(k.equals("lessons") && o.optInt("day")==date.getDayOfWeek().getValue()%7){
                    classes++;
                    String row=o.optString("start")+"  "+o.optString("title");
                    if(first.isEmpty()||row.compareTo(first)<0)first=row;
                }else if(!k.equals("lessons") && date.toString().equals(o.optString("date"))){
                    count++;
                    String row=o.optString("time")+"  "+o.optString("title");
                    if(due.isEmpty()||row.compareTo(due)<0)due=row;
                }
            }
        }
        return classes+" kelas  ·  "+count+" tugas & agenda"+(late==0?"":" · "+late+" terlambat")+(first.isEmpty()?"":"\n"+first)+(due.isEmpty()?"":"\n"+due);
    }
}
