import {
  addDoc,
  collection,
  onSnapshot,
  query,
  updateDoc,
  doc,
  getDocs,
  deleteDoc,
  getDoc,
  increment,
  setDoc,
  where,
  arrayUnion,
  orderBy,
  arrayRemove,
} from "firebase/firestore";

import { db, auth } from "../firebase";

// 👇 ВАЖНО — legacy API для работы с ассетами Expo
import * as FileSystem from "expo-file-system/legacy";
import { Asset } from "expo-asset";

//////////////////////////////////////////////////////
// 📸 ФОТО БОТА И ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
//////////////////////////////////////////////////////
const BOT_PHOTOS = [
  "asset:/assets/photos/fotos1.png",
  "asset:/assets/photos/fotos2.png",
  "asset:/assets/photos/fotos3.png",
  "asset:/assets/photos/fotos4.png",
  "asset:/assets/photos/fotos5.png",
  "asset:/assets/photos/fotos6.png",
];

const assetToBase64 = async (photoPath: string) => {
  try {
    const asset = Asset.fromURI(photoPath);
    await asset.downloadAsync();
    const uri = asset.localUri || asset.uri;
    const base64 = await FileSystem.readAsStringAsync(
      uri!,
      { encoding: FileSystem.EncodingType.Base64 }
    );
    return `data:image/png;base64,${base64.replace(/\n/g, "")}`;
  } catch (e) {
    console.error("Asset to Base64 error:", e);
    return null;
  }
};

// Функция для ответов ботов (теперь работает и в группах, и в обычных чатах)
const replyToChat = async (chatId: string, botId: string, text: string) => {
  // Определяем, группа это или обычный чат
  const groupSnap = await getDoc(doc(db, "groups", chatId));
  const collectionName = groupSnap.exists() ? "groups" : "chats";

  await addDoc(collection(db, collectionName, chatId, "messages"), {
    senderId: botId,
    text: text,
    createdAt: Date.now(),
    seenBy: [botId],
    type: "text",
  });
};

//////////////////////////////////////////////////////
// 🤖 AI ЛОГИКА (Kimid AI & NravAI)
//////////////////////////////////////////////////////

export const askAI = async (message: string, mode: 'normal' | 'code' | 'search' = 'normal') => {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    
    let systemContent = `Ты KimidAI, умный помощник в SendCore. Отвечай кратко. 
Основатель SendCore: Демьян Рожков (ieroglive). Запуск: 21 сентября 2025 года.

ВАЖНО: Когда пишешь код, ОБЯЗАТЕЛЬНО оборачивай его в markdown блоки:
\`\`\`javascript
// код здесь
\`\`\`

Используй язык программирования после тройных кавычек (javascript, typescript, python, css, html и т.д.)`;

    if (mode === 'code') {
      systemContent = `Ты KimidAI в режиме КОДА. Отвечай ТОЛЬКО кодом в markdown блоках. Никакого лишнего текста.`;
    } else if (mode === 'search') {
      systemContent = `Ты KimidAI в режиме ПОИСКА в интернете. Отвечай с актуальными фактами, ссылками и источниками.`;
    }

    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer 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",
        "HTTP-Referer": "https://yourapp.com",
        "X-Title": "SendCore",
      },
      body: JSON.stringify({
        model: "deepseek/deepseek-chat",
        messages: [
          { role: "system", content: systemContent },
          { role: "user", content: message },
        ],
        max_tokens: mode === 'code' ? 800 : 300,
      }),
    });
    clearTimeout(timeout);
    const data = await res.json();
    return data?.choices?.[0]?.message?.content || "🤖 Похоже, я задумался...";
  } catch (err) {
    return "Произошла ошибка при связи с AI 😢";
  }
};

export const askNravAI = async (message: string, personalityPrompt: string = "Ты NravAI. Общайся как живой человек, флиртуй, отвечай коротко (3 предложения).") => {
  try {
    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer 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",
      },
      body: JSON.stringify({
        model: "deepseek/deepseek-chat",
        messages: [
          { role: "system", content: personalityPrompt },
          { role: "user", content: message },
        ],
        temperature: 0.9,
      }),
    });
    const data = await res.json();
    return data?.choices?.[0]?.message?.content || "😊";
  } catch (err) {
    return "Я задумалась... скажи ещё раз?";
  }
};

//////////////////////////////////////////////////////
// 🚀 ОСНОВНЫЕ ФУНКЦИИ ОТПРАВКИ
//////////////////////////////////////////////////////

export const sendMessage = async (chatId: string, senderId: string, text?: string, image?: string) => {
  if (!text && !image) return;
  try {
    const channelSnap = await getDoc(doc(db, "channels", chatId));
    const groupSnap = await getDoc(doc(db, "groups", chatId));
    const collectionName = channelSnap.exists() ? "channels" : (groupSnap.exists() ? "groups" : "chats");

    const isSticker = image && image.includes('sticker');
    const messageType = image ? (isSticker ? "sticker" : "image") : "text";
    const now = Date.now();

    await addDoc(collection(db, collectionName, chatId, "messages"), {
      senderId,
      text: text || "",
      image: image || null,
      createdAt: now,
      seenBy: [senderId],
      type: messageType, 
    });

    const lastMsgPreview = image ? (isSticker ? "Sticker" : "Photo") : text;

    await setDoc(doc(db, collectionName, chatId), {
      lastMessage: lastMsgPreview,
      lastMessageTime: now,
    }, { merge: true });

    // ←←← ИСПРАВЛЕНИЕ: вызываем ботов и в группах тоже
    if (text) {
      autoReplyIfBot(chatId, senderId, text);
    }
  } catch (e) {
    console.error("Send error:", e);
  }
};

export const sendSticker = async (chatId: string, senderId: string, stickerUrl: string) => {
  try {
    const channelSnap = await getDoc(doc(db, "channels", chatId));
    const groupSnap = await getDoc(doc(db, "groups", chatId));
    const collectionName = channelSnap.exists() ? "channels" : (groupSnap.exists() ? "groups" : "chats");
    const now = Date.now();

    await addDoc(collection(db, collectionName, chatId, "messages"), {
      senderId,
      image: stickerUrl,
      type: "sticker",
      text: "",
      createdAt: now,
      seenBy: [senderId],
    });

    await setDoc(doc(db, collectionName, chatId), { 
      lastMessage: "Sticker", 
      lastMessageTime: now 
    }, { merge: true });
  } catch (e) {
    console.error("Send sticker error:", e);
  }
};

//////////////////////////////////////////////////////
// 🤖 ЛОГИКА АВТООТВЕТОВ (БОТЫ)
//////////////////////////////////////////////////////

const autoReplyIfBot = async (chatId: string, senderId: string, text?: string) => {
  if (!text) return;
  const clean = text.toLowerCase().trim();

  // Поддержка как обычных чатов (participants), так и групп (members)
  let chatSnap = await getDoc(doc(db, "chats", chatId));
  let participants: string[] = [];

  if (chatSnap.exists()) {
    participants = chatSnap.data().participants || [];
  } else {
    // Проверяем, является ли это группой
    const groupSnap = await getDoc(doc(db, "groups", chatId));
    if (groupSnap.exists()) {
      participants = groupSnap.data().members || [];
    } else {
      console.log("autoReplyIfBot: ни чат, ни группа не найдены");
      return;
    }
  }

  for (const uid of participants) {
    if (uid === senderId) continue;
    const userSnap = await getDoc(doc(db, "users", uid));
    if (!userSnap.exists()) continue;
    const user = userSnap.data();

    // ==================== NravAI ====================
    if (user.uid === "Nrav_bot") {
      // Получаем данные чата/группы правильно
      let chatData;
      if (chatSnap.exists()) {
        chatData = chatSnap.data();
      } else {
        const groupSnap = await getDoc(doc(db, "groups", chatId));
        chatData = groupSnap.exists() ? groupSnap.data() : {};
      }

      let currentPersonality = chatData.nravPersonality || "softgirl";

      const personalityMap: any = {
        femboy: "Ты милый фембой. Флиртуешь мягко, используешь эмодзи, немного игривый тон.",
        dominant: "Ты доминантный персонаж. Уверенный, слегка дерзкий, говоришь с лёгким превосходством.",
        softgirl: "Ты очень нежная, милая девушка. Романтичная, заботливая, много эмодзи.",
        sexyguy: "Ты сексуальный парень. Говоришь уверенно, с лёгким флиртом, используешь 🔥 и 😉."
      };

      const currentPrompt = personalityMap[currentPersonality] || personalityMap.softgirl;

      if (clean === "/help" || clean === "/start") {
        replyToChat(chatId, uid, `Привет! Я NravAI — твой Character.AI в SendCore 💕

Команды:
 /help — этот список
 /character — список всех персонажей
 /femboy — стать Фембоем
 /softgirl — стать Милой Девушкой
 /dominant — стать Доминантным
 /sexyguy — стать Сексуальным Парнем

Просто напиши команду или начни общаться!`);
        return;
      }

      if (clean === "/character") {
        replyToChat(chatId, uid, `Выбери персонажа:

 /femboy — Фембой 💖
 /softgirl — Милая Девушка 🌸
 /dominant — Доминант 💪
 /sexyguy — Сексуальный парень 🔥

Напиши команду, и я сразу переключусь!`);
        return;
      }

      if (clean === "/femboy") {
        await updateDoc(doc(db, chatSnap.exists() ? "chats" : "groups", chatId), { nravPersonality: "femboy" });
        replyToChat(chatId, uid, "Теперь я Фембой! 💖 Что расскажешь мне сегодня?");
        return;
      }
      if (clean === "/softgirl") {
        await updateDoc(doc(db, chatSnap.exists() ? "chats" : "groups", chatId), { nravPersonality: "softgirl" });
        replyToChat(chatId, uid, "Теперь я Милая Девушка 🌸 Какой у тебя сегодня настрой?");
        return;
      }
      if (clean === "/dominant") {
        await updateDoc(doc(db, chatSnap.exists() ? "chats" : "groups", chatId), { nravPersonality: "dominant" });
        replyToChat(chatId, uid, "Теперь я Доминант 💪 Говори, чего ты хочешь.");
        return;
      }
      if (clean === "/sexyguy") {
        await updateDoc(doc(db, chatSnap.exists() ? "chats" : "groups", chatId), { nravPersonality: "sexyguy" });
        replyToChat(chatId, uid, "Теперь я Сексуальный парень 🔥 Готов к горячему разговору?");
        return;
      }

      const aiText = await askNravAI(text, currentPrompt);
      replyToChat(chatId, uid, aiText);
      return;
    }

    if (user.uid === "bomba_bot") {
      const groupSnap = await getDoc(doc(db, "groups", chatId));
      if (!groupSnap.exists()) {
        replyToChat(chatId, uid, "💣 Bomba_bot работает только в группах!");
        return;
      }

      const groupData = groupSnap.data();
      const isAdmin = groupData.ownerId === senderId || (groupData.admins || []).includes(senderId);

      const gameRef = doc(db, "bomba_games", chatId);
      let gameSnap = await getDoc(gameRef);
      let game = gameSnap.exists() 
        ? gameSnap.data() 
        : { active: false, recruitment: false, players: [] as any[], currentHolder: null, question: "", timerEnd: 0 };

      if (!gameSnap.exists()) {
        await setDoc(gameRef, game);
      }

      const QUESTIONS = [
        "Какой твой самый необычный талант?",
        "Если бы ты мог телепортироваться куда угодно прямо сейчас, куда бы ты отправился?",
        "Расскажи самый смешной случай из твоей жизни",
        "Кто твой любимый мемный персонаж и почему?",
        "Что ты сделаешь, если выиграешь миллион долларов?",
        "Какой суперспособностью ты хотел бы обладать?",
        "Твой самый любимый фильм и почему?",
        "Если бы животные могли говорить, какое животное ты бы спросил первым?",
        "Какой твой самый странный сон?",
        "Что ты ненавидишь больше всего на свете?"
      ];

      if (clean === "/бомба") {
        if (game.recruitment || game.active) {
          replyToChat(chatId, uid, "Игра уже запущена или в процессе набора!");
          return;
        }
        await updateDoc(gameRef, { recruitment: true, active: false, players: [], currentHolder: null });
        replyToChat(chatId, uid, "💣 Игра «Бомба» активирована!\n\nУчастники, пишите /игрок чтобы присоединиться (от 2 до 4 человек)\n\nКогда все готовы — админ пишет /запуск");
        return;
      }

      if (clean === "/игрок") {
        if (!game.recruitment) {
          replyToChat(chatId, uid, "Набор игроков не открыт. Напиши /бомба чтобы начать набор.");
          return;
        }
        if (game.players.length >= 4) {
          replyToChat(chatId, uid, "Максимум 4 игрока!");
          return;
        }
        const senderUsername = (await getDoc(doc(db, "users", senderId))).data()?.username || senderId;
        if (game.players.find((p: any) => p.uid === senderId)) {
          replyToChat(chatId, uid, "Ты уже в игре!");
          return;
        }
        const newPlayers = [...game.players, { uid: senderId, username: senderUsername }];
        await updateDoc(gameRef, { players: newPlayers });
        replyToChat(chatId, uid, `✅ @${senderUsername} присоединился к игре! Игроков: ${newPlayers.length}/4`);
        return;
      }

      if (clean === "/запуск") {
        if (!isAdmin) {
          replyToChat(chatId, uid, "Только админ может запустить игру!");
          return;
        }
        if (!game.recruitment) {
          replyToChat(chatId, uid, "Сначала активируй /бомба");
          return;
        }
        if (game.players.length < 2) {
          replyToChat(chatId, uid, "Нужно минимум 2 игрока!");
          return;
        }
        const shuffled = [...game.players].sort(() => Math.random() - 0.5);
        const firstHolder = shuffled[0];
        const question = QUESTIONS[Math.floor(Math.random() * QUESTIONS.length)];
        const timerEnd = Date.now() + 20000;
        await updateDoc(gameRef, {
          recruitment: false,
          active: true,
          players: shuffled,
          currentHolder: firstHolder.uid,
          question: question,
          timerEnd: timerEnd
        });
        replyToChat(chatId, uid, `🎮 Игра началась! Бомба у @${firstHolder.username} 💣\n\nВопрос: ${question}\n\nУ тебя 20 секунд на ответ!\n\nОтветь и передай: /передать @username`);
        return;
      }

      // Проверка таймера (срабатывает на любое сообщение в группе)
      if (game.active && Date.now() > game.timerEnd) {
        const current = game.players.find((p: any) => p.uid === game.currentHolder);
        if (current) {
          const remaining = game.players.filter((p: any) => p.uid !== game.currentHolder);
          replyToChat(chatId, uid, `💥 БОМБА ВЗОРВАЛАСЬ у @${current.username}! Он выбывает!`);
          if (remaining.length <= 1) {
            const winner = remaining.length === 1 ? remaining[0] : null;
            await updateDoc(gameRef, { active: false, players: [] });
            replyToChat(chatId, uid, winner ? `🏆 Победитель: @${winner.username}!` : "Игра окончена — все выбыли!");
            return;
          } else {
            const newShuffled = [...remaining].sort(() => Math.random() - 0.5);
            const newHolder = newShuffled[0];
            const newQuestion = QUESTIONS[Math.floor(Math.random() * QUESTIONS.length)];
            const newTimer = Date.now() + 20000;
            await updateDoc(gameRef, {
              players: newShuffled,
              currentHolder: newHolder.uid,
              question: newQuestion,
              timerEnd: newTimer
            });
            replyToChat(chatId, uid, `💣 Бомба теперь у @${newHolder.username}\nВопрос: ${newQuestion}\n20 секунд!`);
            return;
          }
        }
      }

      if (clean === "/stop") {
        if (!isAdmin) {
          replyToChat(chatId, uid, "Только админ может остановить игру!");
          return;
        }
        if (game.active || game.recruitment) {
          await updateDoc(gameRef, { active: false, recruitment: false, players: [] });
          replyToChat(chatId, uid, "🛑 Игра остановлена админом.");
        }
        return;
      }

      if (clean.startsWith("/передать ")) {
        if (!game.active) {
          replyToChat(chatId, uid, "Игра не активна.");
          return;
        }
        if (game.currentHolder !== senderId) {
          replyToChat(chatId, uid, "Бомба сейчас не у тебя!");
          return;
        }
        const targetUsername = clean.replace("/передать ", "").trim().replace("@", "");
        const targetPlayer = game.players.find((p: any) => p.username.toLowerCase() === targetUsername.toLowerCase());
        if (!targetPlayer) {
          replyToChat(chatId, uid, "Такого игрока нет в игре!");
          return;
        }
        const newQuestion = QUESTIONS[Math.floor(Math.random() * QUESTIONS.length)];
        const newTimer = Date.now() + 20000;
        await updateDoc(gameRef, {
          currentHolder: targetPlayer.uid,
          question: newQuestion,
          timerEnd: newTimer
        });
        replyToChat(chatId, uid, `✅ Бомба передана @${targetPlayer.username}!\n\nВопрос: ${newQuestion}\nУ тебя 20 секунд!`);
        return;
      }

      replyToChat(chatId, uid, "💣 Неизвестная команда. Основные команды: /бомба, /игрок, /запуск, /передать @username, /stop");
      return;
    }

    if (user.uid === "water_cat") {
      const userDocRef = doc(db, "watercat", senderId);
      let profile = await getDoc(userDocRef);
      if (!profile.exists()) {
        await setDoc(userDocRef, {
          streak: 0,
          lastDrink: null,
          totalLiters: 0,
          catMood: 50,
          catName: "WaterCat",           // новое поле
          catInfo: "Мой виртуальный кот 🐱💧"  // новое поле
        });
        profile = await getDoc(userDocRef);
      }
      const data = profile.data()!;

      const now = new Date();
      const todayStr = now.toDateString();

      if (clean === "/help") {
        replyToChat(chatId, uid, `Привет! Я WaterCat 🐱💧

Команды:
 /help — этот список
 /выпить — выпить воду (ты + я)
 /кормить — покормить кота
 /гладить — погладить кота
 /выгулять — выгулять кота
 /серия — показать твою серию и статистику
 /editname [имя] — дать коту новое имя
 /setinfo [описание] — изменить описание кота
 /profile — посмотреть информацию о коте

Пей воду каждый день — не прерывай серию!`);
        return;
      }

      if (clean.startsWith("/editname")) {
        const newName = text.replace(/\/editname/i, "").trim();
        if (!newName) {
          replyToChat(chatId, uid, "Напиши: /editname НовоеИмя");
          return;
        }
        await updateDoc(userDocRef, { catName: newName });
        replyToChat(chatId, uid, `✅ Имя кота изменено на «${newName}»!`);
        return;
      }

      if (clean.startsWith("/setinfo")) {
        const newInfo = text.replace(/\/setinfo/i, "").trim();
        if (!newInfo) {
          replyToChat(chatId, uid, "Напиши: /setinfo Новое описание кота");
          return;
        }
        await updateDoc(userDocRef, { catInfo: newInfo });
        replyToChat(chatId, uid, `✅ Описание кота обновлено!`);
        return;
      }

      if (clean === "/profile") {
        replyToChat(chatId, uid, `🐱 Информация о твоём коте:

Имя: ${data.catName}
Описание: ${data.catInfo}

🔥 Серия: ${data.streak} дней
💧 Всего выпито: ${data.totalLiters.toFixed(1)} литров
😺 Настроение кота: ${data.catMood}%`);
        return;
      }

      if (clean === "/выпить") {
        const last = data.lastDrink ? new Date(data.lastDrink.seconds * 1000) : null;
        const lastStr = last ? last.toDateString() : null;

        let newStreak = data.streak;
        if (lastStr === todayStr) {
          replyToChat(chatId, uid, "Ты уже пил сегодня! Приходи завтра 🐱");
          return;
        } else {
          const yesterday = new Date(now);
          yesterday.setDate(yesterday.getDate() - 1);
          if (last && last.toDateString() === yesterday.toDateString()) {
            newStreak = data.streak + 1;
          } else {
            newStreak = 1;
          }
        }

        const userLiters = (0.25 + Math.random() * 0.3).toFixed(2);
        const catLiters = (0.1 + Math.random() * 0.3).toFixed(2);

        await updateDoc(userDocRef, {
          streak: newStreak,
          lastDrink: now,
          totalLiters: data.totalLiters + parseFloat(userLiters),
          catMood: Math.min(100, data.catMood + 15)
        });

        replyToChat(chatId, uid, `💧 Ты выпил ${userLiters} л воды!\n🐱 Я тоже выпил ${catLiters} л!\n\n🔥 Твоя серия: ${newStreak} дней!`);
        return;
      }

      if (clean === "/кормить") {
        await updateDoc(userDocRef, { catMood: Math.min(100, data.catMood + 10) });
        replyToChat(chatId, uid, "🐱 Ням-ням! Кот сыт и доволен (+10 настроения)");
        return;
      }

      if (clean === "/гладить") {
        await updateDoc(userDocRef, { catMood: Math.min(100, data.catMood + 8) });
        replyToChat(chatId, uid, "😺 Муррр! Кот мурлычет от удовольствия (+8 настроения)");
        return;
      }

      if (clean === "/выгулять") {
        await updateDoc(userDocRef, { catMood: Math.min(100, data.catMood + 12) });
        replyToChat(chatId, uid, "🐱 Кот счастлив после прогулки! (+12 настроения)");
        return;
      }

      if (clean === "/серия") {
        const liters = data.totalLiters.toFixed(1);
        replyToChat(chatId, uid, `📊 Твоя серия: ${data.streak} дней\n💧 Всего выпито: ${liters} литров\n🐱 Настроение кота: ${data.catMood}%`);
        return;
      }


      replyToChat(chatId, uid, "Не понял команду 😿 Напиши /help");
      return;
    }


    if (user.uid === "keeper") {
      const groupSnap = await getDoc(doc(db, "groups", chatId));
      if (!groupSnap.exists()) {
        replyToChat(chatId, uid, "Keeper работает только в группах.");
        return;
      }

      const groupData = groupSnap.data();
      const isGroupOwner = groupData.ownerId === senderId;
      const isAdmin = (groupData.admins || []).includes(senderId) || isGroupOwner;

      if (!isAdmin) {
        replyToChat(chatId, uid, "Только владелец или админы могут настраивать Keeper.");
        return;
      }


      let modSettings = groupData.moderation || {
        enabled: true,
        warnOnBadWord: true,
        kickOnBadWord: false,
        forbiddenWords: []
      };

      if (clean === "/help") {
        replyToChat(chatId, uid, `🛡️ Keeper — модератор группы

Команды (только для владельца/админов):
 /help — этот список
 /settings — текущие настройки
 /word [слово] — добавить запрещённое слово
 /delword [слово] — удалить запрещённое слово
 /warn on/off — включить/выключить предупреждения
 /kick on/off — включить/выключить автоматический кик
 /clearwords — очистить все запрещённые слова

Keeper автоматически реагирует на запрещённые слова в группе.`);
        return;
      }

      if (clean === "/settings") {
        const words = modSettings.forbiddenWords.length ? modSettings.forbiddenWords.join(", ") : "нет";
        replyToChat(chatId, uid, `Настройки Keeper:

Модерация: ${modSettings.enabled ? "✅ Включена" : "❌ Выключена"}
Предупреждения: ${modSettings.warnOnBadWord ? "✅" : "❌"}
Авто-кик: ${modSettings.kickOnBadWord ? "✅" : "❌"}
Запрещённые слова: ${words}`);
        return;
      }

      if (clean.startsWith("/word ")) {
        const word = clean.replace("/word ", "").trim().toLowerCase();
        if (!word) return;
        if (!modSettings.forbiddenWords.includes(word)) {
          modSettings.forbiddenWords.push(word);
          await updateDoc(doc(db, "groups", chatId), { moderation: modSettings });
          replyToChat(chatId, uid, `✅ Слово "${word}" добавлено в чёрный список`);
        }
        return;
      }

      if (clean.startsWith("/delword ")) {
        const word = clean.replace("/delword ", "").trim().toLowerCase();
        modSettings.forbiddenWords = modSettings.forbiddenWords.filter((w: string) => w !== word);
        await updateDoc(doc(db, "groups", chatId), { moderation: modSettings });
        replyToChat(chatId, uid, `✅ Слово "${word}" удалено`);
        return;
      }

      if (clean === "/warn on") {
        modSettings.warnOnBadWord = true;
        await updateDoc(doc(db, "groups", chatId), { moderation: modSettings });
        replyToChat(chatId, uid, "✅ Предупреждения включены");
        return;
      }
      if (clean === "/warn off") {
        modSettings.warnOnBadWord = false;
        await updateDoc(doc(db, "groups", chatId), { moderation: modSettings });
        replyToChat(chatId, uid, "❌ Предупреждения выключены");
        return;
      }

      if (clean === "/kick on") {
        modSettings.kickOnBadWord = true;
        await updateDoc(doc(db, "groups", chatId), { moderation: modSettings });
        replyToChat(chatId, uid, "✅ Авто-кик включён");
        return;
      }
      if (clean === "/kick off") {
        modSettings.kickOnBadWord = false;
        await updateDoc(doc(db, "groups", chatId), { moderation: modSettings });
        replyToChat(chatId, uid, "❌ Авто-кик выключен");
        return;
      }

      if (clean === "/clearwords") {
        modSettings.forbiddenWords = [];
        await updateDoc(doc(db, "groups", chatId), { moderation: modSettings });
        replyToChat(chatId, uid, "✅ Все запрещённые слова очищены");
        return;
      }

      // Реакция на сообщения в группе (модерация)
      if (modSettings.enabled && modSettings.forbiddenWords.length > 0) {
        const lowerText = text.toLowerCase();
        const badWord = modSettings.forbiddenWords.find((w: string) => lowerText.includes(w));
        if (badWord) {
          if (modSettings.warnOnBadWord) {
            replyToChat(chatId, uid, `⚠️ @${senderId} предупреждение! Запрещённое слово: ${badWord}`);
          }
          if (modSettings.kickOnBadWord && senderId !== groupData.ownerId) {
            await updateDoc(doc(db, "groups", chatId), {
              members: arrayRemove(senderId)
            });
            replyToChat(chatId, uid, `🚫 @${senderId} кикнут за нарушение правил`);
          }
          return;
        }
      }
      return;
    }

    // 1. Анонимный бот (оставлено без изменений)
    if (user.uid === "anon_bot") {
      const anonProfilesRef = collection(db, "anon_profiles");

      const messagesSnap = await getDocs(collection(db, "chats", chatId, "messages"));
      const botMessages = messagesSnap.docs.filter(d => d.data().senderId === uid);
      if (botMessages.length === 0) {
        const welcomeText = `Привет! Я Anon_bot 👤

Все доступные команды для анонимного чата:

 /help — показать этот список команд
 /анкета [текст] — установить или показать свою анкету
 /список — список всех анонимных участников
 /random — случайный участник
 /myprofile — показать мою анкету
 /profile @username — посмотреть анкету пользователя
 /like — поставить лайк собеседнику
 /report — пожаловаться на сообщение

Просто пиши команды!`;
        replyToChat(chatId, uid, welcomeText);
        return;
      }

      if (clean.startsWith("/help") || clean === "/start") {
        const helpText = `Все команды Anon_bot:

 /help — этот список
 /анкета [текст] — установить анкету
 /список — список участников
 /random — случайный участник
 /myprofile — моя анкета
 /profile @username — анкета пользователя
 /like — лайк
 /report — жалоба`;
        replyToChat(chatId, uid, helpText);
        continue;
      }

      if (clean.startsWith("/анкета")) {
        const bioText = text.replace(/\/анкета/i, "").trim();
        if (!bioText) {
          const myProfile = await getDoc(doc(db, "anon_profiles", senderId));
          replyToChat(chatId, uid, myProfile.exists() ? `📝 Ваша анкета: "${myProfile.data().bio}"` : "Напишите: /анкета [о себе]");
        } else {
          const senderSnap = await getDoc(doc(db, "users", senderId));
          await setDoc(doc(db, "anon_profiles", senderId), {
            uid: senderId,
            username: senderSnap.data()?.username || "anonymous",
            bio: bioText,
            lastActive: Date.now()
          });
          replyToChat(chatId, uid, "✅ Анкета сохранена!");
        }
        continue;
      }
      if (clean === "/список") {
        const snap = await getDocs(query(anonProfilesRef, where("uid", "!=", senderId)));
        let listText = "👥 Участники:\n";
        snap.forEach(d => listText += `@${d.data().username} — ${d.data().bio}\n`);
        replyToChat(chatId, uid, listText);
        continue;
      }
      if (clean === "/random") {
        const snap = await getDocs(query(anonProfilesRef, where("uid", "!=", senderId)));
        if (snap.empty) {
          replyToChat(chatId, uid, "Пока нет других анонимов 😔");
        } else {
          const random = snap.docs[Math.floor(Math.random() * snap.docs.length)].data();
          replyToChat(chatId, uid, `🎲 Случайный участник:\n@${random.username} — ${random.bio}`);
        }
        continue;
      }
      if (clean === "/myprofile") {
        const myProfile = await getDoc(doc(db, "anon_profiles", senderId));
        replyToChat(chatId, uid, myProfile.exists() ? `📝 Твоя анкета: "${myProfile.data().bio}"` : "У тебя ещё нет анкеты. Напиши /анкета [текст]");
        continue;
      }
      if (clean.startsWith("/profile")) {
        const username = clean.replace("/profile", "").trim();
        if (!username) {
          replyToChat(chatId, uid, "Используй /profile @username");
          continue;
        }
        replyToChat(chatId, uid, `Анкета @${username} пока не найдена (можно расширить)`);
        continue;
      }
      if (clean === "/like") {
        replyToChat(chatId, uid, "❤️ Ты поставил лайк собеседнику! (функция в разработке)");
        continue;
      }
      if (clean === "/report") {
        replyToChat(chatId, uid, "🚩 Жалоба отправлена модераторам. Спасибо!");
        continue;
      }
      continue;
    }

    // 2. Бот статистики (без изменений)
    if (user.uid === "stats_bot") {
      const statsRef = doc(db, "groupStats", chatId);
      if (clean === "/stats") {
        const sSnap = await getDoc(statsRef);
        replyToChat(chatId, uid, sSnap.exists() ? `📊 Сообщений: ${sSnap.data().totalMessages}` : "Статистики нет.");
      } else {
        await setDoc(statsRef, { totalMessages: increment(1) }, { merge: true });
      }
      continue;
    }

    // 3. Обычные боты / ИИ (без изменений)
    if (!user.isBot) continue;

    if (clean.includes("скинь фото")) {
      const randomIndex = Math.floor(Math.random() * BOT_PHOTOS.length);
      const base64 = await assetToBase64(BOT_PHOTOS[randomIndex]);
      if (base64) {
        const now = Date.now();
        await addDoc(collection(db, "chats", chatId, "messages"), { 
          senderId: uid, image: base64, createdAt: now, seenBy: [uid], type: "image" 
        });
        await updateDoc(doc(db, "chats", chatId), { lastMessage: "📷 Photo", lastMessageTime: now });
      }
      continue; 
    }
  
    if (user.isAI) {
      let mode: 'normal' | 'code' | 'search' = 'normal';
      let queryText = text;
      if (clean.startsWith('/code') || clean.includes('код')) {
        mode = 'code';
        queryText = text.replace(/\/code\s*/i, '').trim() || text;
      } else if (clean.startsWith('/search') || clean.includes('поиск')) {
        mode = 'search';
        queryText = text.replace(/\/search\s*/i, '').trim() || text;
      } else if (clean.startsWith('/normal') || clean.includes('обычный')) {
        mode = 'normal';
      }
      const aiText = await askAI(queryText, mode);
      replyToChat(chatId, uid, aiText);
      continue;
    }
  }
};

//////////////////////////////////////////////////////
// 🛠 СЕРВИСНЫЕ ФУНКЦИИ (УДАЛЕНИЕ, ПОДПИСКА, ПРОЧТЕНИЕ)
//////////////////////////////////////////////////////

export const deleteMessage = async (chatId: string, messageId: string, isGroupOrChannel: boolean) => {
  try {
    let collectionName = isGroupOrChannel ? "groups" : "chats";
    let messageRef = doc(db, collectionName, chatId, "messages", messageId);
    let snap = await getDoc(messageRef);

    if (!snap.exists() && isGroupOrChannel) {
      collectionName = "channels";
      messageRef = doc(db, collectionName, chatId, "messages", messageId);
      snap = await getDoc(messageRef);
    }

    if (snap.exists()) await deleteDoc(messageRef);
  } catch (e) {
    console.error("Delete error:", e);
  }
};

export const editMessage = async (chatId: string, messageId: string, newText: string) => {
  await updateDoc(doc(db, "chats", chatId, "messages", messageId), { text: newText, edited: true });
};

export const subscribeMessages = (chatId: string, isGroup: boolean, callback: (msgs: any[]) => void) => {
  const collectionName = isGroup ? "groups" : "chats";
  
  // ИСПРАВЛЕНИЕ: Добавляем orderBy в запрос Firestore
  const q = query(
    collection(db, collectionName, chatId, "messages"),
    orderBy("createdAt", "asc") // <-- Сортировка на уровне запроса
  );

  return onSnapshot(q, (snap) => {
    const msgs = snap.docs.map(d => ({ id: d.id, ...d.data() })) as any[];
    
    // Дополнительная сортировка в памяти на всякий случай
    const sorted = msgs.sort((a, b) => {
      const aTime = a.createdAt?.toMillis ? a.createdAt.toMillis() : (a.createdAt || 0);
      const bTime = b.createdAt?.toMillis ? b.createdAt.toMillis() : (b.createdAt || 0);
      return aTime - bTime;
    });

    callback(sorted);

    // Логика "Прочитано"
    const user = auth.currentUser;
    if (user) {
      snap.docs.forEach(async (d) => {
        const data = d.data();
        if (data.senderId !== user.uid && !data.seenBy?.includes(user.uid)) {
          await updateDoc(doc(db, collectionName, chatId, "messages", d.id), {
            seenBy: arrayUnion(user.uid)
          });
        }
      });
    }
  });
};

export const markChatAsSeen = async (chatId: string) => {
  const user = auth.currentUser;
  if (!user) return;
  const snap = await getDocs(collection(db, "chats", chatId, "messages"));
  snap.forEach(async (d) => {
    const data = d.data();
    if (data.senderId !== user.uid && !data.seenBy?.includes(user.uid)) {
      await updateDoc(doc(db, "chats", chatId, "messages", d.id), { seenBy: arrayUnion(user.uid) });
    }
  });
};