package com.rattib.app;
import android.app.*;import android.content.*;import android.net.Uri;import android.os.Build;import org.json.*;
public class Reminders {
  static final String CH="rattib_v3";
  static SharedPreferences sp(Context c){return c.getSharedPreferences("rem",0);}
  /** قناة الإشعارات: نغمة رتّب (إن وُجد الملف) وإلا نغمة الهاتف، واهتزاز خفيف. */
  static void channel(Context c){if(Build.VERSION.SDK_INT>=26){NotificationManager m=c.getSystemService(NotificationManager.class);
    NotificationChannel ch=new NotificationChannel(CH,"تذكيرات رتّب",NotificationManager.IMPORTANCE_HIGH);ch.setDescription("تذكير بالمهام والمواعيد");ch.enableVibration(true);ch.setVibrationPattern(new long[]{0,250,120,250});ch.enableLights(true);ch.setLightColor(0xFF48685A);ch.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
    int r=c.getResources().getIdentifier("rattib_chime","raw",c.getPackageName());
    Uri u=r>0?Uri.parse("android.resource://"+c.getPackageName()+"/"+r):android.media.RingtoneManager.getDefaultUri(android.media.RingtoneManager.TYPE_NOTIFICATION);
    ch.setSound(u,new android.media.AudioAttributes.Builder().setUsage(android.media.AudioAttributes.USAGE_NOTIFICATION).setContentType(android.media.AudioAttributes.CONTENT_TYPE_SONIFICATION).build());m.createNotificationChannel(ch);}}
  static boolean save(Context c,String j){return sp(c).edit().putString("list",j).commit() && schedule(c);}
  static PendingIntent pi(Context c,String id,String t,String x,long at,int f,String rid){Intent i=new Intent(c,AlarmReceiver.class).putExtra("id",id).putExtra("rid",rid).putExtra("title",t).putExtra("text",x).putExtra("at",at);return PendingIntent.getBroadcast(c,id.hashCode(),i,f|PendingIntent.FLAG_IMMUTABLE);}
  static void arm(Context c,AlarmManager am,long at,PendingIntent p){if(Build.VERSION.SDK_INT<31||am.canScheduleExactAlarms())am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,at,p);else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,at,p);}
  /** يلغي التنبيهات القديمة ثم يجدول أول موعد قادم لكل تذكير (نفس requestCode = لا تكرار). */
  static boolean schedule(Context c){try{AlarmManager am=c.getSystemService(AlarmManager.class);SharedPreferences p=sp(c);
    JSONArray old=new JSONArray(p.getString("ids","[]"));
    for(int k=0;k<old.length();k++){PendingIntent o=pi(c,old.getString(k),"","",0,PendingIntent.FLAG_NO_CREATE,"");if(o!=null){am.cancel(o);o.cancel();}}
    JSONArray l=new JSONArray(p.getString("list","[]")),ids=new JSONArray();long now=System.currentTimeMillis();
    for(int k=0;k<l.length();k++){JSONObject r=l.getJSONObject(k);JSONArray t=r.getJSONArray("times");long at=0;
      for(int q=0;q<t.length();q++)if(t.getLong(q)>now){at=t.getLong(q);break;}
      if(at==0)continue;String id=r.getString("id");
      arm(c,am,at,pi(c,id,r.getString("title"),r.getString("text"),at,PendingIntent.FLAG_UPDATE_CURRENT,id));ids.put(id);}
    p.edit().putString("ids",ids.toString()).apply();return true;}catch(Exception e){android.util.Log.w("Rattib","Reminder scheduling failed",e);return false;}}
  static android.graphics.Bitmap logo(Context c){try{android.graphics.drawable.Drawable d=c.getPackageManager().getApplicationIcon(c.getPackageName());int w=Math.max(d.getIntrinsicWidth(),192),h=Math.max(d.getIntrinsicHeight(),192);android.graphics.Bitmap b=android.graphics.Bitmap.createBitmap(w,h,android.graphics.Bitmap.Config.ARGB_8888);android.graphics.Canvas cv=new android.graphics.Canvas(b);d.setBounds(0,0,w,h);d.draw(cv);return b;}catch(Exception e){return null;}}
  static PendingIntent act(Context c,String id,String rid,String a,String title,String text,int nid){Intent i=new Intent(c,ActionReceiver.class).putExtra("rid",rid).putExtra("a",a).putExtra("title",title).putExtra("text",text).putExtra("nid",nid);return PendingIntent.getBroadcast(c,(id+a).hashCode(),i,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);}
  /** نص الإشعار من بيانات المستخدم فقط؛ الأزرار: تم / غفوة. */
  static void notifyNow(Context c,String id,String rid,String title,String text,boolean acts){channel(c);int nid=id.hashCode();
    Intent o=new Intent(c,MainActivity.class).putExtra("open",rid).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP);
    PendingIntent tap=PendingIntent.getActivity(c,nid,o,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
    Notification.Builder b=Build.VERSION.SDK_INT>=26?new Notification.Builder(c,CH):new Notification.Builder(c);
    b.setSmallIcon(R.drawable.ic_stat).setContentTitle(title).setColor(0xFF48685A).setAutoCancel(true).setContentIntent(tap).setCategory(Notification.CATEGORY_REMINDER).setVisibility(Notification.VISIBILITY_PRIVATE).setWhen(System.currentTimeMillis());
    if(text!=null&&text.length()>0)b.setContentText(text).setStyle(new Notification.BigTextStyle().bigText(text));
    android.graphics.Bitmap lg=logo(c);if(lg!=null)b.setLargeIcon(lg);
    if(acts){b.addAction(R.drawable.ic_stat,"تم",act(c,id,rid,"done",title,text,nid));b.addAction(R.drawable.ic_stat,"غفوة 10 د",act(c,id,rid,"snz",title,text,nid));}
    if(Build.VERSION.SDK_INT<26)b.setPriority(Notification.PRIORITY_HIGH).setDefaults(Notification.DEFAULT_ALL);
    try{c.getSystemService(NotificationManager.class).notify(nid,b.build());}catch(SecurityException e){android.util.Log.w("Rattib","Notifications not permitted");}}
  static void testAlarm(Context c){AlarmManager am=c.getSystemService(AlarmManager.class);long at=System.currentTimeMillis()+60000;arm(c,am,at,pi(c,"test","تجربة المنبّه","",at,PendingIntent.FLAG_UPDATE_CURRENT,"test"));}
  public static class AlarmReceiver extends BroadcastReceiver{@Override public void onReceive(Context c,Intent i){
    String id=i.getStringExtra("id"),rid=i.getStringExtra("rid");if(rid==null||rid.length()==0)rid=id;
    notifyNow(c,id,rid,i.getStringExtra("title"),i.getStringExtra("text"),true);
    long at=i.getLongExtra("at",0);
    try{JSONArray l=new JSONArray(sp(c).getString("list","[]"));for(int k=0;k<l.length();k++){JSONObject r=l.getJSONObject(k);if(r.getString("id").equals(id)){JSONArray t=r.getJSONArray("times"),n=new JSONArray();for(int q=0;q<t.length();q++)if(t.getLong(q)>at)n.put(t.getLong(q));r.put("times",n);}}sp(c).edit().putString("list",l.toString()).apply();}catch(Exception e){}
    schedule(c);}}
  /** زرّا الإشعار: «غفوة» يعيد التنبيه بعد 10 دقائق، و«تم» يُسجَّل ويُطبَّق على المهمة عند فتح التطبيق. */
  public static class ActionReceiver extends BroadcastReceiver{@Override public void onReceive(Context c,Intent i){
    String rid=i.getStringExtra("rid"),a=i.getStringExtra("a"),title=i.getStringExtra("title"),text=i.getStringExtra("text");
    c.getSystemService(NotificationManager.class).cancel(i.getIntExtra("nid",0));
    if("snz".equals(a)){long at=System.currentTimeMillis()+600000;arm(c,c.getSystemService(AlarmManager.class),at,pi(c,"s_"+rid,title,text,at,PendingIntent.FLAG_UPDATE_CURRENT,rid));return;}
    try{SharedPreferences p=sp(c);JSONArray q=new JSONArray(p.getString("acts","[]"));q.put(new JSONObject().put("id",rid).put("a",a));
      JSONArray l=new JSONArray(p.getString("list","[]")),n=new JSONArray();for(int k=0;k<l.length();k++){JSONObject r=l.getJSONObject(k);if(!(r.getString("id").equals(rid)&&r.optInt("stop")==1))n.put(r);}
      p.edit().putString("acts",q.toString()).putString("list",n.toString()).apply();}catch(Exception e){}
    schedule(c);}}
  public static class BootReceiver extends BroadcastReceiver{@Override public void onReceive(Context c,Intent i){schedule(c);}}
}
