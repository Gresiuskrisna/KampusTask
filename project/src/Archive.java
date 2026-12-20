package id.kampustask.personal;
import android.content.*;
import android.net.Uri;
import java.io.*;
import java.util.*;
import java.util.concurrent.*;
import java.nio.charset.StandardCharsets;
import org.json.*;

final class Archive {
    static final ExecutorService worker=Executors.newSingleThreadExecutor();
    static void changed(Context c,String before){
        Context app=c.getApplicationContext();
        worker.execute(()->{
            if(!before.isEmpty())try{
                File dir=new File(app.getFilesDir(),"history");
                dir.mkdirs();
                File tmp=new File(dir,"saving");
                try(FileOutputStream out=new FileOutputStream(tmp)){out.write(before.getBytes(StandardCharsets.UTF_8));}
                tmp.renameTo(new File(dir,System.currentTimeMillis()+".json"));
                String[] names=names(app);
                for(int i=8;i<names.length;i++)new File(dir,names[i]).delete();
            }catch(Exception ignored){}
            mirror(app);
        });
    }
    static String[] names(Context c){
        String[] list=new File(c.getFilesDir(),"history").list((d,n)->n.endsWith(".json"));
        if(list==null)return new String[0];
        Arrays.sort(list,Collections.reverseOrder());
        return list;
    }
    static byte[] remote(Context c,Uri file)throws Exception{
        try(InputStream in=c.getContentResolver().openInputStream(file)){
            ByteArrayOutputStream buffer=new ByteArrayOutputStream();
            byte[] chunk=new byte[8192];int n;
            while((n=in.read(chunk))!=-1){
                if(buffer.size()+n>MainActivity.LIMIT)throw new IOException();
                buffer.write(chunk,0,n);
            }
            return buffer.toByteArray();
        }
    }
    static String stamp(byte[] bytes)throws Exception{
        return android.util.Base64.encodeToString(java.security.MessageDigest.getInstance("SHA-256").digest(bytes),android.util.Base64.NO_WRAP);
    }
    static void mirror(Context c){
        SharedPreferences p=Alarm.prefs(c);
        String path=p.getString("mirror","");
        if(path.isEmpty())return;
        try{
            byte[] data=Alarm.read(c).getBytes(StandardCharsets.UTF_8);
            String last=p.getString("remoteStamp","");
            if(!last.isEmpty()){
                String newer=stamp(remote(c,Uri.parse(path)));
                if(!last.equals(newer)&&!stamp(data).equals(newer)){
                    p.edit().putLong("synced",-2).apply();return;
                }
            }
            if(!path.equals(p.getString("mirror","")))return;
            try(OutputStream out=c.getContentResolver().openOutputStream(Uri.parse(path),"wt")){out.write(data);}
            p.edit().putString("remoteStamp",stamp(data)).putLong("synced",System.currentTimeMillis()).apply();
        }catch(Exception e){p.edit().putLong("synced",-1).apply();}
    }
}
