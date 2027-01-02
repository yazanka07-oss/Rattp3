package com.rattib.app;
import android.app.*;import android.content.*;import android.net.Uri;import android.os.Build;import org.json.*;
public class Reminders {
  static final String CH="rattib_v3", SILENT="rattib_silent_v46";
  static SharedPreferences sp(Context c){return c.getSharedPreferences("rem",0);}
  /** قناة الإشعارات: نغمة رتّب (إن وُجد الملف) وإلا نغمة الهاتف، واهتزاز خفيف. */
  static void channel(Context c){if(Build.VERSION.SDK_INT>=26){NotificationManager m=c.getSystemService(NotificationManager.class);
    NotificationChannel ch=new NotificationChannel(CH,"تذكيرات رتّب",NotificationManager.IMPORTANCE_HIGH);ch.setDescription("تذكير بالمهام والمواعيد");ch.enableVibration(true);ch.setVibrationPattern(new long[]{0,250,120,250});ch.enableLights(true);ch.setLightColor(0xFF48685A);ch.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
    int r=c.getResources().getIdentifier("rattib_chime","raw",c.getPackageName());
    Uri u=r>0?Uri.parse("android.resource://"+c.getPackageName()+"/"+r):android.media.RingtoneManager.getDefaultUri(android.media.RingtoneManager.TYPE_NOTIFICATION);
    ch.setSound(u,new android.media.AudioAttributes.Builder().setUsage(android.media.AudioAttributes.USAGE_NOTIFICATION).setContentType(android.media.AudioAttributes.CONTENT_TYPE_SONIFICATION).build());m.createNotificationChannel(ch);NotificationChannel silent=new NotificationChannel(SILENT,"رتّب — صامت",NotificationManager.IMPORTANCE_LOW);silent.setSound(null,null);silent.enableVibration(false);silent.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);m.createNotificationChannel(silent);}}
  static synchronized boolean save(Context c,String j){try{SharedPreferences p=sp(c);JSONArray list;JSONObject prefs=new JSONObject();if(j.trim().startsWith("["))list=new JSONArray(j);else{JSONObject payload=new JSONObject(j);list=payload.getJSONArray("list");prefs=payload.getJSONObject("prefs");}JSONArray queued=new JSONArray(p.getString("acts","[]")),filtered=new JSONArray();for(int k=0;k<list.length();k++){JSONObject r=list.getJSONObject(k);boolean done=false;for(int q=0;q<queued.length();q++)if(r.optInt("stop")==1&&r.optString("id").equals(queued.getJSONObject(q).optString("id")))done=true;if(!done)filtered.put(r);}return p.edit().putString("list",filtered.toString()).putString("prefs",prefs.toString()).commit()&&schedule(c);}catch(Exception e){return false;}}
  static JSONObject prefs(Context c){try{return new JSONObject(sp(c).getString("prefs","{}"));}catch(Exception e){return new JSONObject();}}
  static JSONObject record(Context c,String rid){try{JSONArray a=new JSONArray(sp(c).getString("list","[]"));for(int k=0;k<a.length();k++)if(a.getJSONObject(k).optString("id").equals(rid))return a.getJSONObject(k);}catch(Exception e){}return new JSONObject();}
  static boolean quiet(JSONObject p){if(!p.optBoolean("quiet"))return false;String a=p.optString("quietStart","22:00"),b=p.optString("quietEnd","07:00");String n=new java.text.SimpleDateFormat("HH:mm",java.util.Locale.US).format(new java.util.Date());return a.compareTo(b)<0?n.compareTo(a)>=0&&n.compareTo(b)<0:n.compareTo(a)>=0||n.compareTo(b)<0;}

  static PendingIntent pi(Context c,String id,String t,String x,long at,int f,String rid){Intent i=new Intent(c,AlarmReceiver.class).setData(Uri.parse("rattib://alarm/"+Uri.encode(id))).putExtra("id",id).putExtra("rid",rid).putExtra("title",t).putExtra("text",x).putExtra("at",at);return PendingIntent.getBroadcast(c,id.hashCode(),i,f|PendingIntent.FLAG_IMMUTABLE);}
  static void arm(Context c,AlarmManager am,long at,PendingIntent p){if(Build.VERSION.SDK_INT<31||am.canScheduleExactAlarms())am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,at,p);else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,at,p);}
  /** يلغي التنبيهات القديمة ثم يجدول أول موعد قادم لكل تذكير (نفس requestCode = لا تكرار). */
  static synchronized boolean schedule(Context c){try{AlarmManager am=c.getSystemService(AlarmManager.class);SharedPreferences p=sp(c);
    JSONArray old=new JSONArray(p.getString("ids","[]"));
    for(int k=0;k<old.length();k++){PendingIntent o=pi(c,old.getString(k),"","",0,PendingIntent.FLAG_NO_CREATE,"");if(o!=null){am.cancel(o);o.cancel();}}
    JSONArray l=new JSONArray(p.getString("list","[]")),ids=new JSONArray(),snoozes=new JSONArray(p.getString("snoozes","[]"));for(int k=0;k<snoozes.length();k++)l.put(snoozes.getJSONObject(k));long now=System.currentTimeMillis();
    for(int k=0;k<l.length();k++){JSONObject r=l.getJSONObject(k);JSONArray t=r.getJSONArray("times");long at=0;
      for(int q=0;q<t.length();q++)if(t.getLong(q)>now){at=t.getLong(q);break;}
      if(at==0)continue;String id=r.getString("id");
      arm(c,am,at,pi(c,id,r.getString("title"),r.getString("text"),at,PendingIntent.FLAG_UPDATE_CURRENT,r.optString("rid",id)));ids.put(id);}
    p.edit().putString("ids",ids.toString()).commit();return true;}catch(Exception e){android.util.Log.w("Rattib","Reminder scheduling failed",e);return false;}}
  static android.graphics.Bitmap logo(Context c){try{android.graphics.drawable.Drawable d=c.getPackageManager().getApplicationIcon(c.getPackageName());int w=Math.max(d.getIntrinsicWidth(),192),h=Math.max(d.getIntrinsicHeight(),192);android.graphics.Bitmap b=android.graphics.Bitmap.createBitmap(w,h,android.graphics.Bitmap.Config.ARGB_8888);android.graphics.Canvas cv=new android.graphics.Canvas(b);d.setBounds(0,0,w,h);d.draw(cv);return b;}catch(Exception e){return null;}}
  static PendingIntent act(Context c,String id,String rid,String a,String title,String text,int nid){Intent i=new Intent(c,ActionReceiver.class).setData(Uri.parse("rattib://action/"+Uri.encode(id)+"/"+a)).putExtra("rid",rid).putExtra("a",a).putExtra("title",title).putExtra("text",text).putExtra("nid",nid);return PendingIntent.getBroadcast(c,(id+a).hashCode(),i,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);}
  /** نص الإشعار من بيانات المستخدم فقط؛ الأزرار: تم / غفوة. */
  static void notifyNow(Context c,String id,String rid,String title,String text,boolean acts){channel(c);int nid=id.hashCode();
    JSONObject p=prefs(c),r=record(c,rid);boolean task=r.optInt("stop")==1||rid.startsWith("rm_");boolean smart=rid.startsWith("smart_");boolean silent=!p.optBoolean("sound",true)||quiet(p);String originalTitle=title,originalText=text;if(p.optBoolean("privacy")){title="رتّب";text="لديك إشعار جديد";}Intent o=new Intent(c,MainActivity.class).setData(Uri.parse("rattib://open/"+Uri.encode(rid))).putExtra("open",rid).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP);
    PendingIntent tap=PendingIntent.getActivity(c,nid,o,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
    Notification.Builder b=Build.VERSION.SDK_INT>=26?new Notification.Builder(c,silent?SILENT:CH):new Notification.Builder(c);
    b.setSmallIcon(R.drawable.ic_stat).setContentTitle(title).setColor(0xFF48685A).setAutoCancel(true).setContentIntent(tap).setCategory(Notification.CATEGORY_REMINDER).setVisibility(Notification.VISIBILITY_PRIVATE).setWhen(System.currentTimeMillis());
    if(text!=null&&text.length()>0)b.setContentText(text).setStyle(new Notification.BigTextStyle().bigText(text));
    android.graphics.Bitmap lg=logo(c);if(lg!=null)b.setLargeIcon(lg);
    if(acts&&!smart){if(task)b.addAction(R.drawable.ic_stat,"تم",act(c,id,rid,"done",originalTitle,originalText,nid));Intent sz=new Intent(c,MainActivity.class).setData(Uri.parse("rattib://snooze/"+Uri.encode(rid))).putExtra("open","snooze:"+rid).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP);b.addAction(R.drawable.ic_stat,"غفوة",PendingIntent.getActivity(c,nid,sz,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE));if(task){Intent f=new Intent(c,MainActivity.class).setData(Uri.parse("rattib://focus/"+Uri.encode(rid))).putExtra("open","focus:"+rid).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP);b.addAction(R.drawable.ic_stat,"تركيز",PendingIntent.getActivity(c,nid,f,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE));}}
    if(Build.VERSION.SDK_INT<26)b.setPriority(silent?Notification.PRIORITY_LOW:Notification.PRIORITY_HIGH).setDefaults(silent?0:Notification.DEFAULT_ALL);
    try{c.getSystemService(NotificationManager.class).notify(nid,b.build());}catch(SecurityException e){android.util.Log.w("Rattib","Notifications not permitted");}}
  static void testAlarm(Context c){AlarmManager am=c.getSystemService(AlarmManager.class);long at=System.currentTimeMillis()+60000;arm(c,am,at,pi(c,"test","تجربة المنبّه","",at,PendingIntent.FLAG_UPDATE_CURRENT,"test"));}
  public static class AlarmReceiver extends BroadcastReceiver{@Override public void onReceive(Context c,Intent i){
    String id=i.getStringExtra("id"),rid=i.getStringExtra("rid");if(rid==null||rid.length()==0)rid=id;
    notifyNow(c,id,rid,i.getStringExtra("title"),i.getStringExtra("text"),true);
    long at=i.getLongExtra("at",0);
    try{JSONArray l=new JSONArray(sp(c).getString("list","[]"));for(int k=0;k<l.length();k++){JSONObject r=l.getJSONObject(k);if(r.getString("id").equals(id)){JSONArray t=r.getJSONArray("times"),n=new JSONArray();for(int q=0;q<t.length();q++)if(t.getLong(q)>at)n.put(t.getLong(q));r.put("times",n);}}sp(c).edit().putString("list",l.toString()).apply();}catch(Exception e){}
    try{SharedPreferences p=sp(c);JSONArray a=new JSONArray(p.getString("snoozes","[]")),n=new JSONArray();for(int k=0;k<a.length();k++)if(!a.getJSONObject(k).optString("id").equals(id))n.put(a.getJSONObject(k));p.edit().putString("snoozes",n.toString()).commit();}catch(Exception e){}
    schedule(c);}}
  /** زرّا الإشعار: «غفوة» يعيد التنبيه بعد 10 دقائق، و«تم» يُسجَّل ويُطبَّق على المهمة عند فتح التطبيق. */
  public static class ActionReceiver extends BroadcastReceiver{@Override public void onReceive(Context c,Intent i){
    String rid=i.getStringExtra("rid"),a=i.getStringExtra("a"),title=i.getStringExtra("title"),text=i.getStringExtra("text");
    c.getSystemService(NotificationManager.class).cancel(i.getIntExtra("nid",0));
    if(a!=null&&a.startsWith("snz")){try{int n="snz".equals(a)?10:Integer.parseInt(a.substring(3));if(n!=5&&n!=10&&n!=15&&n!=30&&n!=60)return;long at=System.currentTimeMillis()+n*60000L;SharedPreferences p=sp(c);JSONArray old=new JSONArray(p.getString("snoozes","[]")),list=new JSONArray();for(int k=0;k<old.length();k++)if(!rid.equals(old.getJSONObject(k).optString("rid")))list.put(old.getJSONObject(k));list.put(new JSONObject().put("id","s_"+rid).put("rid",rid).put("title",title).put("text",text).put("times",new JSONArray().put(at)));p.edit().putString("snoozes",list.toString()).commit();schedule(c);}catch(Exception e){}return;}
    if(!"done".equals(a))return;
    try{SharedPreferences p=sp(c);JSONArray q=new JSONArray(p.getString("acts","[]"));q.put(new JSONObject().put("id",rid).put("a",a));
      JSONArray l=new JSONArray(p.getString("list","[]")),n=new JSONArray();for(int k=0;k<l.length();k++){JSONObject r=l.getJSONObject(k);if(!(r.getString("id").equals(rid)&&r.optInt("stop")==1))n.put(r);}
      JSONArray sn=new JSONArray(p.getString("snoozes","[]")),keep=new JSONArray();for(int k=0;k<sn.length();k++)if(!rid.equals(sn.getJSONObject(k).optString("rid")))keep.put(sn.getJSONObject(k));p.edit().putString("acts",q.toString()).putString("list",n.toString()).putString("snoozes",keep.toString()).commit();}catch(Exception e){}
    schedule(c);}}
  public static class BootReceiver extends BroadcastReceiver{@Override public void onReceive(Context c,Intent i){schedule(c);}}
}
