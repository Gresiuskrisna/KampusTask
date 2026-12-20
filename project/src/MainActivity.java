package id.kampustask.personal;

import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.os.*;
import android.provider.Settings;
import android.net.Uri;
import android.view.*;
import android.webkit.*;
import android.util.Base64;
import android.widget.Toast;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.concurrent.*;

public class MainActivity extends Activity {
    WebView page;
    boolean ready;
    volatile String candidate="",candidateStamp="";
    static final String URL="https://kampus.invalid/index.html";
    final ExecutorService files=Executors.newSingleThreadExecutor();
    static final int LIMIT=4000000;

    public void onCreate(Bundle b){
        super.onCreate(b);
        Alarm.channels(this);
        page=new WebView(this);
        android.widget.FrameLayout root=new android.widget.FrameLayout(this);
        root.addView(page);
        if(Build.VERSION.SDK_INT>=35){
            root.setOnApplyWindowInsetsListener((v,w)->{
                android.graphics.Insets i=w.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
                v.setPadding(i.left,i.top,i.right,i.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        curtain=new android.widget.Button(this);
        curtain.setText("Buka kunci KampusTask");
        curtain.setTextColor(0xffffffff);
        curtain.setBackgroundColor(0xff3849ec);
        curtain.setOnClickListener(v->unlock(false));
        root.addView(curtain,new android.widget.FrameLayout.LayoutParams(-1,-1));
        curtain.setVisibility(View.GONE);
        protect();
        setContentView(root);
        WebSettings opts=page.getSettings();
        opts.setJavaScriptEnabled(true);
        opts.setAllowContentAccess(false);
        opts.setAllowFileAccess(false);
        opts.setBlockNetworkLoads(true);
        page.setWebChromeClient(new WebChromeClient());
        page.setWebViewClient(new WebViewClient(){
            public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){return true;}
            public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){
                Uri u=r.getUrl();
                String path=u.getPath();
                if("kampus.invalid".equals(u.getHost()) && path!=null && path.matches("/(assets/)?[a-zA-Z0-9_.-]+")){
                    String ext=path.substring(path.lastIndexOf('.')+1);
                    String mime=ext.equals("html")?"text/html":ext.equals("css")?"text/css":ext.equals("js")?"application/javascript":ext.equals("ttf")?"font/ttf":
                        ext.equals("svg")?"image/svg+xml":MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext);
                    try{return new WebResourceResponse(mime,"UTF-8",getAssets().open(path.substring(1)));}catch(Exception ignored){}
                }
                return new WebResourceResponse("text/plain","UTF-8",null);
            }
            public void onPageFinished(WebView v,String url){ready=true;openTarget();}
        });
        page.addJavascriptInterface(new Bridge(),"Kampus");
        page.loadUrl(URL);
        if(Build.VERSION.SDK_INT>=33)getOnBackInvokedDispatcher().registerOnBackInvokedCallback(0,this::back);
    }
    void js(String code){runOnUiThread(()->{if(!isDestroyed())page.evaluateJavascript(code,null);});}
    public void onBackPressed(){back();}
    void back(){if(curtain.getVisibility()==View.VISIBLE){moveTaskToBack(true);return;}page.evaluateJavascript("androidBack()",r->{if(!"true".equals(r))moveTaskToBack(true);});}
    protected void onNewIntent(Intent intent){super.onNewIntent(intent);setIntent(intent);openTarget();}
    void openTarget(){
        String id=getIntent().getStringExtra("entry");
        if(ready && id!=null && id.matches("[a-zA-Z0-9_-]{1,64}")){
            js("openEntry('"+id+"')");
            getIntent().removeExtra("entry");
        }
    }
    protected void onResume(){
        super.onResume();
        if(ready)js("reconcile();refresh()");
        Alarm.sync(this);
    }
    protected void onDestroy(){files.shutdown();page.destroy();super.onDestroy();}
    void message(String msg){runOnUiThread(()->Toast.makeText(this,msg,Toast.LENGTH_LONG).show());}
    void launch(Intent it,int id){
        runOnUiThread(()->{try{startActivityForResult(it,id);}catch(Exception e){message("Pilihan ini tidak tersedia di HP kamu.");}});
    }
    android.widget.Button curtain;
    boolean authenticating=false,changing=false;
    android.media.MediaRecorder recorder;
    android.media.MediaPlayer player;
    String audio;
    boolean secure(){return Alarm.prefs(this).getBoolean("lock",false);}
    void protect(){
        if(secure()){
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
            page.setVisibility(View.INVISIBLE);
            curtain.setVisibility(View.VISIBLE);
        }
    }
    void unlock(boolean change){
        if(authenticating)return;
        KeyguardManager manager=getSystemService(KeyguardManager.class);
        if(!manager.isDeviceSecure()){
            message("Aktifkan kunci layar HP untuk memakai fitur ini.");
            return;
        }
        changing=change;
        authenticating=true;
        if(Build.VERSION.SDK_INT>=30){
            try{
                new android.hardware.biometrics.BiometricPrompt.Builder(this)
                  .setTitle("Buka KampusTask")
                  .setAllowedAuthenticators(android.hardware.biometrics.BiometricManager.Authenticators.BIOMETRIC_WEAK|android.hardware.biometrics.BiometricManager.Authenticators.DEVICE_CREDENTIAL)
                  .build().authenticate(new CancellationSignal(),getMainExecutor(),new android.hardware.biometrics.BiometricPrompt.AuthenticationCallback(){
                      public void onAuthenticationSucceeded(android.hardware.biometrics.BiometricPrompt.AuthenticationResult r){finishAuth(true);}
                      public void onAuthenticationError(int code,CharSequence msg){finishAuth(false);}
                  });
                return;
            }catch(Exception ignored){}
        }
        Intent i=manager.createConfirmDeviceCredentialIntent("KampusTask","Konfirmasi kunci layar");
        if(i!=null)startActivityForResult(i,22);else finishAuth(false);
    }
    void finishAuth(boolean ok){
        authenticating=false;
        if(!ok||isDestroyed())return;
        if(changing){
            Alarm.prefs(this).edit().putBoolean("lock",!secure()).apply();
            getSystemService(NotificationManager.class).cancelAll();
            TodayWidget.update(this);
            if(secure())getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
            else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
        }
        curtain.setVisibility(View.GONE);
        page.setVisibility(View.VISIBLE);
        if(ready)js("refresh()");
    }
    protected void onStop(){
        protect();
        if(recorder!=null)stopRecord();
        stopPlayer();
        super.onStop();
    }
    void stopPlayer(){if(player!=null){player.release();player=null;}}
    void startRecord(){
        if(checkSelfPermission(android.Manifest.permission.RECORD_AUDIO)!=PackageManager.PERMISSION_GRANTED){
            requestPermissions(new String[]{android.Manifest.permission.RECORD_AUDIO},23);return;
        }
        try{
            stopPlayer();
            audio=java.util.UUID.randomUUID().toString();
            recorder=new android.media.MediaRecorder();
            recorder.setAudioSource(android.media.MediaRecorder.AudioSource.MIC);
            recorder.setOutputFormat(android.media.MediaRecorder.OutputFormat.MPEG_4);
            recorder.setAudioEncoder(android.media.MediaRecorder.AudioEncoder.AAC);
            recorder.setOutputFile(new File(getFilesDir(),audio+".m4a").getPath());
            recorder.prepare();recorder.start();
            js("recording(true)");
        }catch(Exception e){if(recorder!=null)recorder.release();recorder=null;message("Mikrofon tidak dapat digunakan.");}
    }
    void stopRecord(){
        if(recorder==null)return;
        try{
            recorder.stop();
            js("attached('"+audio+"','Rekaman "+java.time.LocalTime.now().toString().substring(0,5)+".m4a')");
        }catch(Exception e){message("Rekaman terlalu singkat atau gagal disimpan.");}
        finally{recorder.release();recorder=null;js("recording(false)");}
    }
    void attachment(Uri uri){
        try{
            getContentResolver().takePersistableUriPermission(uri,Intent.FLAG_GRANT_READ_URI_PERMISSION);
            String key=java.util.UUID.randomUUID().toString(),name="Lampiran";
            try(android.database.Cursor cur=getContentResolver().query(uri,new String[]{"_display_name"},null,null,null)){
                if(cur!=null&&cur.moveToFirst())name=cur.getString(0);
            }
            getSharedPreferences("links",0).edit().putString(key,uri.toString()).apply();
            js("attached('"+key+"',"+org.json.JSONObject.quote(name)+")");
        }catch(Exception e){message("Pilih dokumen yang memberi izin baca permanen.");}
    }
    void showFile(String key){
        if(!key.matches("[a-f0-9-]{36}"))return;
        String link=getSharedPreferences("links",0).getString(key,null);
        try{
            if(link!=null){
                Uri u=Uri.parse(link);
                launch(new Intent(Intent.ACTION_VIEW).setDataAndType(u,getContentResolver().getType(u)).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION),32);
            }else{
                if(player!=null){stopPlayer();message("Pemutaran dihentikan.");return;}
                player=new android.media.MediaPlayer();
                player.setDataSource(new File(getFilesDir(),key+".m4a").getPath());
                player.prepare();player.setOnCompletionListener(mp->stopPlayer());player.start();
                message("Ketuk lagi untuk berhenti.");
            }
        }catch(Exception e){stopPlayer();message("Lampiran tidak tersedia di HP ini.");}
    }
    void restoreBytes(byte[] data){
        js("importBackup('"+Base64.encodeToString(data,Base64.NO_WRAP)+"')");
    }

    public class Bridge {
        @JavascriptInterface public void attach(){
            launch(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*")
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION|Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION),20);
        }
        @JavascriptInterface public void media(String key){runOnUiThread(()->showFile(key));}
        @JavascriptInterface public void record(){runOnUiThread(()->{if(recorder!=null)stopRecord();else startRecord();});}
        @JavascriptInterface public void silence(){runOnUiThread(()->{stopPlayer();stopRecord();});}
        @JavascriptInterface public boolean secured(){return secure();}
        @JavascriptInterface public void lockToggle(){runOnUiThread(()->unlock(true));}
        @JavascriptInterface public String versions(){return new org.json.JSONArray(java.util.Arrays.asList(Archive.names(MainActivity.this))).toString();}
        @JavascriptInterface public void version(String name){
            if(name.matches("[0-9]+[.]json"))files.execute(()->{
                try{restoreBytes(java.nio.file.Files.readAllBytes(new File(getFilesDir(),"history/"+name).toPath()));}
                catch(Exception e){message("Versi ini tidak lagi tersedia.");}
            });
        }
        @JavascriptInterface public String mirroring(){
            SharedPreferences p=Alarm.prefs(MainActivity.this);
            return p.getString("mirror","").isEmpty()?"":String.valueOf(p.getLong("synced",0));
        }
        @JavascriptInterface public void connect(){
            launch(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                .addFlags(Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION|Intent.FLAG_GRANT_WRITE_URI_PERMISSION|Intent.FLAG_GRANT_READ_URI_PERMISSION)
                .setType("*/*"),24);
        }
        @JavascriptInterface public void pull(){
            String path=Alarm.prefs(MainActivity.this).getString("mirror","");
            Archive.worker.execute(()->{
                try{
                    byte[] bytes=Archive.remote(MainActivity.this,Uri.parse(path));
                    candidate=path;candidateStamp=Archive.stamp(bytes);
                    js("importBackup('"+Base64.encodeToString(bytes,Base64.NO_WRAP)+"',"+org.json.JSONObject.quote(candidate)+","+org.json.JSONObject.quote(candidateStamp)+")");
                }
                catch(Exception e){message("Tidak dapat membaca berkas bersama.");}
            });
        }
        @JavascriptInterface public void acceptSync(String uri,String stamp){
            if(uri.equals(candidate)&&stamp.equals(candidateStamp)){
                Alarm.prefs(MainActivity.this).edit().putString("mirror",uri).putString("remoteStamp",stamp).putLong("synced",System.currentTimeMillis()).apply();
                candidate="";candidateStamp="";
            }
        }
        @JavascriptInterface public void mirror(boolean on){
            if(!on){
                Alarm.prefs(MainActivity.this).edit().remove("mirror").remove("remoteStamp").remove("synced").apply();
                js("refresh()");return;
            }
            launch(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                .addFlags(Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION|Intent.FLAG_GRANT_WRITE_URI_PERMISSION|Intent.FLAG_GRANT_READ_URI_PERMISSION)
                .setType("application/json").putExtra(Intent.EXTRA_TITLE,"KampusTask-otomatis.json"),21);
        }


        @JavascriptInterface public String readData(){return Alarm.read(MainActivity.this);}
        @JavascriptInterface public boolean saveData(String data){
            if(data.getBytes(StandardCharsets.UTF_8).length>LIMIT)return false;
            return Alarm.save(MainActivity.this,data);
        }
        @JavascriptInterface public void backup(){
            launch(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                .setType("application/json").putExtra(Intent.EXTRA_TITLE,"KampusTask-"+LocalDate.now()+".json"),1);
        }
        @JavascriptInterface public void restore(){
            launch(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"),2);
        }
        @JavascriptInterface public boolean enabled(){return getSystemService(NotificationManager.class).areNotificationsEnabled();}
        @JavascriptInterface public boolean exact(){return Alarm.exact(MainActivity.this);}
        @JavascriptInterface public void permission(){
            runOnUiThread(()->{
                if(Build.VERSION.SDK_INT>=33 && checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED &&
                   !getPreferences(0).getBoolean("asked",false)){
                    getPreferences(0).edit().putBoolean("asked",true).apply();
                    requestPermissions(new String[]{android.Manifest.permission.POST_NOTIFICATIONS},5);
                }else launch(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE,getPackageName()),3);
            });
        }
        @JavascriptInterface public void punctual(){
            if(Build.VERSION.SDK_INT>=31)launch(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,Uri.parse("package:"+getPackageName())),4);
        }
        @JavascriptInterface public void test(){Alarm.demo(MainActivity.this);}
    }
    public void onRequestPermissionsResult(int req,String[] keys,int[] result){
        super.onRequestPermissionsResult(req,keys,result);
        if(req==23 && result.length>0 && result[0]==0)startRecord();
        if(ready)js("refresh()");
    }
    protected void onActivityResult(int req,int status,Intent data){
        super.onActivityResult(req,status,data);
        if(req==22){finishAuth(status==RESULT_OK);return;}
        if(req==24&&status==RESULT_OK&&data!=null&&data.getData()!=null){
            Uri file=data.getData();
            files.execute(()->{
                try{
                    getContentResolver().takePersistableUriPermission(file,Intent.FLAG_GRANT_WRITE_URI_PERMISSION|Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    byte[] bytes=Archive.remote(this,file);
                    candidate=file.toString();candidateStamp=Archive.stamp(bytes);
                    js("importBackup('"+Base64.encodeToString(bytes,Base64.NO_WRAP)+"',"+org.json.JSONObject.quote(candidate)+","+org.json.JSONObject.quote(candidateStamp)+")");
                }catch(Exception e){message("Pilih JSON KampusTask dengan izin baca dan tulis.");}
            });return;
        }
        if(req==20||req==21){
            if(status!=RESULT_OK||data==null||data.getData()==null)return;
            Uri file=data.getData();
            if(req==20)attachment(file);
            else try{
                getContentResolver().takePersistableUriPermission(file,Intent.FLAG_GRANT_WRITE_URI_PERMISSION|Intent.FLAG_GRANT_READ_URI_PERMISSION);
                Alarm.prefs(this).edit().putString("mirror",file.toString()).remove("remoteStamp").putLong("synced",0).apply();
                Archive.worker.execute(()->{Archive.mirror(this);js("refresh()");});
            }catch(Exception e){message("Penyedia ini tidak mendukung cadangan otomatis.");}
            return;
        }
        if((req!=1&&req!=2)||status!=RESULT_OK||data==null||data.getData()==null)return;
        Uri uri=data.getData();
        files.execute(()->{
            try{
                if(req==1){
                    String raw=Alarm.read(this);
                    if(raw.isEmpty())throw new IOException();
                    try(OutputStream out=getContentResolver().openOutputStream(uri,"wt")){
                        out.write(raw.getBytes(StandardCharsets.UTF_8));
                    }
                    message("Cadangan berhasil disimpan.");
                }else{
                    ByteArrayOutputStream buffer=new ByteArrayOutputStream();
                    try(InputStream in=getContentResolver().openInputStream(uri)){
                        byte[] chunk=new byte[8192];int n;
                        while((n=in.read(chunk))!=-1){if(buffer.size()+n>LIMIT)throw new IOException();buffer.write(chunk,0,n);}
                    }
                    js("importBackup('"+Base64.encodeToString(buffer.toByteArray(),Base64.NO_WRAP)+"')");
                }
            }catch(Exception e){message(req==1?"Gagal menyimpan cadangan.":"Berkas tidak dapat dibaca atau melebihi 4 MB.");}
        });
    }
}
