package id.kampustask.personal;
import java.time.*;
import java.util.*;
import org.json.*;
class Check{
 public static void main(String[] args)throws Exception{
  ZoneId z=ZoneId.of("Asia/Makassar");
  long now=LocalDateTime.parse("2026-12-20T23:30").atZone(z).toInstant().toEpochMilli();
  String raw="{lessons:[{day:1,start:'00:15',end:'01:45',lead:30,id:'class'}],tasks:[{id:'done',date:'2026-12-21',time:'08:00',lead:15,done:true},{id:'active',date:'2026-12-21',time:'07:00',lead:60}],reminders:[{id:'off',lead:-1},{id:'on',date:'2026-12-21',time:'08:00',lead:0}]}";
  List<Agenda.Event> e=Agenda.events(raw,now,z);
  if(e.size()!=4||e.get(0).at!=now+900000||e.get(1).at!=now+23400000||e.get(2).at!=now+30600000||e.get(3).at-e.get(0).at!=604800000L)throw new Error();
  JSONObject db=new JSONObject(raw);
  db.getJSONArray("tasks").getJSONObject(1).put("smart",true);
  db.put("settings",new JSONObject().put("morning",true));
  db.put("focus",new JSONObject().put("end",now+1500000));
  List<Agenda.Event> v3=Agenda.events(db.toString(),now,z);
  if(v3.size()!=11||v3.stream().filter(x->x.type==0).count()!=5||v3.stream().noneMatch(x->x.type==3&&x.at==now+27000000&&x.detail.contains("1 kelas")&&x.detail.contains("2 tugas")))throw new Error();
  System.out.println("OK - smart reminders, morning summary, focus timer");
  System.out.println("OK - WITA, midnight, next week, completed and disabled, timed events");
 }
}
