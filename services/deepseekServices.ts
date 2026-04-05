export const askDeepSeek = async (message: string) => {
    try {
      const res = await fetch(
        "https://api.deepseek.com/v1/chat/completions",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": "Bearer sk-56deada7edb04deb94907e857fe396c3",
          },
          body: JSON.stringify({
            model: "deepseek-chat",
            messages: [
              { role: "system", content: "Ты дружелюбный помощник в чате." },
              { role: "user", content: message }
            ],
            temperature: 0.7,
            max_tokens: 150
          })
        }
      );
  
      if (!res.ok) {
        console.log("DeepSeek error:", await res.text());
        return "Ошибка AI 😢";
      }
  
      const data = await res.json();
      return data.choices?.[0]?.message?.content || "...";
    } catch (e) {
      console.log(e);
      return "Ошибка сети 😢";
    }
  };
  