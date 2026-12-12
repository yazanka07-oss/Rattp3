package com.rattib.app;
import android.Manifest;import android.app.*;import android.content.*;import android.content.pm.PackageManager;import android.net.Uri;import android.os.*;import android.webkit.*;
import androidx.webkit.WebViewAssetLoader;
public class MainActivity extends Activity {
  WebView wv; PermissionRequest pendingReq; String pendingOpen;
  @Override protected void onCreate(Bundle b){super.onCreate(b);Reminders.channel(this);
    java.util.ArrayList<String> need=new java.util.ArrayList<>();
    if(Build.VERSION.SDK_INT>=33&&checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED)need.add(Manifest.permission.POST_NOTIFICATIONS);
    if(checkSelfPermission(Manifest.permission.RECORD_AUDIO)!=PackageManager.PERMISSION_GRANTED)need.add(Manifest.permission.RECORD_AUDIO);
    if(!need.isEmpty())requestPermissions(need.toArray(new String[0]),1);
    wv=new WebView(this);setContentView(wv);WebSettings s=wv.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setMediaPlaybackRequiresUserGesture(false);
    final WebViewAssetLoader al=new WebViewAssetLoader.Builder().addPathHandler("/assets/",new WebViewAssetLoader.AssetsPathHandler(this)).build();
    wv.setWebViewClient(new WebViewClient(){@Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){return al.shouldInterceptRequest(r.getUrl());}});
    wv.setWebChromeClient(new WebChromeClient(){@Override public void onPermissionRequest(final PermissionRequest r){runOnUiThread(()->{
      if(checkSelfPermission(Manifest.permission.RECORD_AUDIO)==PackageManager.PERMISSION_GRANTED)r.grant(r.getResources());else{pendingReq=r;requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO},2);}});}});
    wv.addJavascriptInterface(new Object(){
      @JavascriptInterface public void sync(String j){Reminders.save(MainActivity.this,j);}
      @JavascriptInterface public String pending(){String p=pendingOpen;pendingOpen=null;return p==null?"":p;}
      @JavascriptInterface public String status(){try{org.json.JSONObject o=new org.json.JSONObject();o.put("notif",getSystemService(NotificationManager.class).areNotificationsEnabled());o.put("exact",Build.VERSION.SDK_INT<31||getSystemService(AlarmManager.class).canScheduleExactAlarms());o.put("battery",getSystemService(PowerManager.class).isIgnoringBatteryOptimizations(getPackageName()));o.put("mic",checkSelfPermission(Manifest.permission.RECORD_AUDIO)==PackageManager.PERMISSION_GRANTED);o.put("scheduled",new org.json.JSONArray(Reminders.sp(MainActivity.this).getString("ids","[]")).length());return o.toString();}catch(Exception e){return "{}";}}
      @JavascriptInterface public void testNow(){Reminders.notifyNow(MainActivity.this,"test","test","إشعار تجريبي","",true);}
      @JavascriptInterface public void testAlarm(){Reminders.testAlarm(MainActivity.this);}
      @JavascriptInterface public void battery(){runOnUiThread(()->{try{startActivity(new Intent(android.provider.Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,Uri.parse("package:"+getPackageName())));}catch(Exception e){startActivity(new Intent(android.provider.Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS));}});}
      @JavascriptInterface public void soundSettings(){runOnUiThread(()->{try{startActivity(new Intent(android.provider.Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS).putExtra(android.provider.Settings.EXTRA_APP_PACKAGE,getPackageName()).putExtra(android.provider.Settings.EXTRA_CHANNEL_ID,Reminders.CH));}catch(Exception e){startActivity(new Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(android.provider.Settings.EXTRA_APP_PACKAGE,getPackageName()));}});}
      @JavascriptInterface public String takeActions(){android.content.SharedPreferences p=Reminders.sp(MainActivity.this);String s=p.getString("acts","[]");p.edit().putString("acts","[]").apply();return s;}
      @JavascriptInterface public void settings(){runOnUiThread(()->startActivity(new Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(android.provider.Settings.EXTRA_APP_PACKAGE,getPackageName())));}
      @JavascriptInterface public void addToCalendar(String title,long start,long end,boolean allDay,String notes){runOnUiThread(()->{try{Intent i=new Intent(Intent.ACTION_INSERT).setData(android.provider.CalendarContract.Events.CONTENT_URI).putExtra(android.provider.CalendarContract.Events.TITLE,title).putExtra(android.provider.CalendarContract.Events.DESCRIPTION,notes).putExtra(android.provider.CalendarContract.EXTRA_EVENT_BEGIN_TIME,start).putExtra(android.provider.CalendarContract.EXTRA_EVENT_END_TIME,end).putExtra(android.provider.CalendarContract.EXTRA_EVENT_ALL_DAY,allDay);startActivity(i);}catch(Exception e){wv.evaluateJavascript("toast('لا يوجد تطبيق تقويم على هذا الهاتف','error')",null);}});}
      @JavascriptInterface public void exact(){if(Build.VERSION.SDK_INT>=31&&!getSystemService(AlarmManager.class).canScheduleExactAlarms())startActivity(new Intent(android.provider.Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,Uri.parse("package:"+getPackageName())));}
    },"RattibAndroid");
    pendingOpen=getIntent().getStringExtra("open");
    wv.loadUrl("https://appassets.androidplatform.net/assets/rattib.html");}
  @Override protected void onNewIntent(Intent i){super.onNewIntent(i);String o=i.getStringExtra("open");if(o!=null)wv.evaluateJavascript("window.openFromNative&&openFromNative("+org.json.JSONObject.quote(o)+")",null);}
  @Override public void onRequestPermissionsResult(int c,String[] p,int[] g){if(c==2&&pendingReq!=null){if(g.length>0&&g[0]==PackageManager.PERMISSION_GRANTED)pendingReq.grant(pendingReq.getResources());else pendingReq.deny();pendingReq=null;}}
  @Override public void onBackPressed(){wv.evaluateJavascript("(function(){return S.v=='home'&&!$('#mb').classList.contains('o')})()",v->{if("true".equals(v))finish();else wv.evaluateJavascript("history.back()",null);});}
}
