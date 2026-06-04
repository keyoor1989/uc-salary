async function sendPushNotification(expoPushToken, title, body, data = {}) {
  const message = {
    to: expoPushToken,
    sound: 'default',
    title,
    body,
    data,
  };

  try {
    const response = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Accept-encoding': 'gzip, deflate',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(message),
    });

    const result = await response.json();
    return result;
  } catch (error) {
    console.error('Push notification error:', error);
    return null;
  }
}

async function sendPushToUser(prisma, userId, title, body, data = {}) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { expoPushToken: true },
  });

  if (user?.expoPushToken) {
    return sendPushNotification(user.expoPushToken, title, body, data);
  }
}

async function sendPushToUsers(prisma, userIds, title, body, data = {}) {
  const users = await prisma.user.findMany({
    where: {
      id: { in: userIds },
      expoPushToken: { not: null },
    },
    select: { expoPushToken: true },
  });

  const tokens = users.map((u) => u.expoPushToken);
  const messages = tokens.map((token) => ({
    to: token,
    sound: 'default',
    title,
    body,
    data,
  }));

  if (messages.length === 0) return;

  try {
    const response = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Accept-encoding': 'gzip, deflate',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(messages),
    });

    return await response.json();
  } catch (error) {
    console.error('Bulk push notification error:', error);
    return null;
  }
}

module.exports = {
  sendPushNotification,
  sendPushToUser,
  sendPushToUsers,
};
