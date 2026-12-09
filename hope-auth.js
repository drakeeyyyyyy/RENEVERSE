const supabase = window.hopeSupabase.getClient();
const { data: authData, error: authError } = await supabase.auth.getUser();
if (authError) throw authError;
const userId = authData.user.id;


const { data: profile, error: profileError } = await supabase
  .from("profiles")
  .select("user_id, full_name, department, avatar_url, created_at, updated_at")
  .eq("user_id", userId)
  .single();
if (profileError) throw profileError;


const { data: settings, error: settingsError } = await supabase
  .from("user_settings")
  .upsert({ user_id: userId, theme: "system", locale: "en", time_zone: "UTC" }, {
    onConflict: "user_id"
  })
  .select()
  .single();
if (settingsError) throw settingsError;


const { data: unread, error: notificationError } = await supabase
  .from("notifications")
  .select("notification_id, notification_type, title, body, created_at")
  .is("read_at", null)
  .order("created_at", { ascending: false })
  .limit(50);
if (notificationError) throw notificationError;