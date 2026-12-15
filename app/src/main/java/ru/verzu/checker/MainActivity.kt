package ru.verzu.checker

import android.app.Activity
import android.os.Bundle
import android.graphics.Color
import android.view.Gravity
import android.view.View
import android.view.inputmethod.InputMethodManager
import android.content.Context
import android.widget.*
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

class MainActivity : Activity() {
    private val worker = Executors.newSingleThreadExecutor()
    private lateinit var input: EditText
    private lateinit var status: TextView
    private lateinit var result: LinearLayout
    private lateinit var search: Button
    private val red = Color.rgb(235, 48, 65)
    private val bg = Color.rgb(9, 10, 13)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = bg
        window.navigationBarColor = bg
        val root = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(22, 30, 22, 24); setBackgroundColor(bg) }
        val brand = TextView(this).apply { text = "VERZU CHECKER"; textSize = 25f; setTextColor(Color.WHITE); gravity = Gravity.CENTER; setTypeface(null, 1) }
        root.addView(brand, LinearLayout.LayoutParams(-1, 64))
        val subtitle = TextView(this).apply { text = "MINECRAFT JAVA PROFILE LOOKUP"; textSize = 11f; gravity = Gravity.CENTER; setTextColor(Color.LTGRAY) }
        root.addView(subtitle, LinearLayout.LayoutParams(-1, 34))
        input = EditText(this).apply { hint = "Введите ник, например Steve"; setSingleLine(true); setTextColor(Color.WHITE); setHintTextColor(Color.GRAY); setPadding(16, 12, 16, 12); setBackgroundColor(Color.rgb(28, 29, 34)); filters = arrayOf(android.text.InputFilter.LengthFilter(16)) }
        val inputParams = LinearLayout.LayoutParams(-1, 58); inputParams.topMargin = 26; root.addView(input, inputParams)
        search = Button(this).apply { text = "ПРОВЕРИТЬ"; setTextColor(Color.WHITE); setBackgroundTintList(android.content.res.ColorStateList.valueOf(red)); setOnClickListener { lookup() } }
        val btnParams = LinearLayout.LayoutParams(-1, 54); btnParams.topMargin = 14; root.addView(search, btnParams)
        status = TextView(this).apply { text = "Введите ник Minecraft для поиска публичного профиля."; textSize = 14f; setTextColor(Color.LTGRAY); setPadding(2, 22, 2, 14) }
        root.addView(status)
        result = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(16, 16, 16, 16); setBackgroundColor(Color.rgb(24, 25, 30)); visibility = View.GONE }
        root.addView(result, LinearLayout.LayoutParams(-1, -2))
        val note = TextView(this).apply { text = "Поиск использует публичные API Minecraft. Данные аккаунта и пароли не запрашиваются."; textSize = 11f; setTextColor(Color.GRAY); setPadding(2, 24, 2, 0) }
        root.addView(note)
        setContentView(ScrollView(this).apply { addView(root) })
    }

    private fun lookup() {
        val name = input.text.toString().trim()
        if (!Regex("^[A-Za-z0-9_]{3,16}$").matches(name)) { status.text = "Ник должен содержать 3–16 латинских букв, цифр или _."; return }
        (getSystemService(Context.INPUT_METHOD_SERVICE) as InputMethodManager).hideSoftInputFromWindow(input.windowToken, 0)
        search.isEnabled = false; status.text = "Ищем профиль $name…"; result.visibility = View.GONE
        worker.execute {
            try {
                val profile = request("https://api.minecraftservices.com/minecraft/profile/lookup/name/$name")
                val id = profile.getString("id")
                val foundName = profile.optString("name", name)
                runOnUiThread { showProfile(foundName, id) }
            } catch (first: Exception) {
                try {
                    val profile = request("https://api.mojang.com/users/profiles/minecraft/$name")
                    val id = profile.getString("id")
                    val foundName = profile.optString("name", name)
                    runOnUiThread { showProfile(foundName, id) }
                } catch (second: Exception) {
                    runOnUiThread { status.text = if (second.message?.contains("404") == true || first.message?.contains("404") == true) "Публичный профиль $name не найден." else "Не удалось получить ответ от Minecraft API. Попробуйте позже."; search.isEnabled = true }
                }
            }
        }
    }

    private fun request(address: String): JSONObject {
        val connection = (URL(address).openConnection() as HttpURLConnection).apply { requestMethod = "GET"; connectTimeout = 12000; readTimeout = 12000; setRequestProperty("Accept", "application/json"); setRequestProperty("User-Agent", "VERZU-CHECKER-Android/1.0") }
        try {
            val code = connection.responseCode
            val stream = if (code in 200..299) connection.inputStream else connection.errorStream
            val body = stream?.bufferedReader()?.use { it.readText() } ?: "{}"
            if (code !in 200..299) throw Exception("HTTP $code")
            return JSONObject(body)
        } finally { connection.disconnect() }
    }

    private fun showProfile(name: String, rawId: String) {
        val uuid = if (rawId.length == 32) rawId.replace(Regex("(.{8})(.{4})(.{4})(.{4})(.{12})"), "$1-$2-$3-$4-$5") else rawId
        status.text = "Профиль найден"
        result.removeAllViews()
        result.addView(TextView(this).apply { text = name; textSize = 23f; setTextColor(Color.WHITE); setTypeface(null, 1) })
        result.addView(TextView(this).apply { text = "UUID: $uuid"; textSize = 13f; setTextColor(Color.LTGRAY); setPadding(0, 12, 0, 14) })
        result.addView(Button(this).apply { text = "КОПИРОВАТЬ UUID"; setOnClickListener { (getSystemService(Context.CLIPBOARD_SERVICE) as android.content.ClipboardManager).setPrimaryClip(android.content.ClipData.newPlainText("Minecraft UUID", uuid)); Toast.makeText(this@MainActivity, "UUID скопирован", Toast.LENGTH_SHORT).show() } })
        result.addView(Button(this).apply { text = "ОТКРЫТЬ NAMEMC"; setOnClickListener { startActivity(android.content.Intent(android.content.Intent.ACTION_VIEW, android.net.Uri.parse("https://namemc.com/search?q=$name"))) } })
        search.isEnabled = true; result.visibility = View.VISIBLE
    }

    override fun onDestroy() { worker.shutdownNow(); super.onDestroy() }
}
