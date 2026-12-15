const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": status === 200 ? "public, max-age=300" : "no-store",
    "x-content-type-options": "nosniff"
  }
});

export async function onRequestGet({ params }) {
  const name = String(params.name || "").trim();
  if (!/^[A-Za-z0-9_]{3,16}$/.test(name)) {
    return json({ error: "Некорректный Minecraft-ник." }, 400);
  }

  const endpoints = [
    "https://api.minecraftservices.com/minecraft/profile/lookup/name/" + encodeURIComponent(name),
    "https://api.mojang.com/users/profiles/minecraft/" + encodeURIComponent(name)
  ];

  for (const endpoint of endpoints) {
    try {
      const response = await fetch(endpoint, {
        headers: { "accept": "application/json", "user-agent": "VERZU-CHECKER/0.1" },
        cf: { cacheTtl: 300, cacheEverything: true }
      });
      if (response.status === 404 || response.status === 204) {
        return json({ error: "Профиль не найден." }, 404);
      }
      if (response.status === 429) {
        return json({ error: "Источник ограничил частоту запросов. Попробуйте позже." }, 429);
      }
      if (!response.ok) continue;

      const profile = await response.json();
      if (!profile || !/^[a-f0-9]{32}$/i.test(profile.id || "") || !profile.name) continue;
      return json({ id: profile.id.toLowerCase(), name: profile.name });
    } catch (error) {
      // Retry with the alternate public profile endpoint.
    }
  }
  return json({ error: "Сервис профилей Minecraft временно недоступен." }, 503);
}
