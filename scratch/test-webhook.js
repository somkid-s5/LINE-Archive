async function runTests() {
  const url = 'http://localhost:3000/api/webhook/line';
  
  // Test Case 1: Simple text message in a group from Alice
  const textPayload = {
    destination: "U1234567890abcdef1234567890abcdef",
    events: [
      {
        type: "message",
        message: {
          type: "text",
          id: "msg_999901",
          text: "Hello, this is a real-time message synced via webhook!"
        },
        timestamp: Date.now(),
        source: {
          type: "group",
          groupId: "group_webhook_test",
          userId: "user_alice"
        },
        mode: "active"
      }
    ]
  };

  // Test Case 2: Self message (outgoing) from us
  const selfPayload = {
    destination: "U1234567890abcdef1234567890abcdef",
    events: [
      {
        type: "message",
        message: {
          type: "text",
          id: "msg_999902",
          text: "Awesome, I'm replying to Alice!"
        },
        timestamp: Date.now() + 5000,
        source: {
          type: "group",
          groupId: "group_webhook_test",
          userId: "my_user_id_test" // We configure this as MY_LINE_USER_ID during the test run
        },
        mode: "active"
      }
    ]
  };

  console.log("Sending text webhook payload...");
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-line-signature': 'bypass-for-testing'
      },
      body: JSON.stringify(textPayload)
    });
    const data = await res.json();
    console.log("Text Webhook Response:", res.status, data);
  } catch (err) {
    console.error("Text Webhook Error:", err);
  }

  console.log("\nSending self text webhook payload...");
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-line-signature': 'bypass-for-testing'
      },
      body: JSON.stringify(selfPayload)
    });
    const data = await res.json();
    console.log("Self Webhook Response:", res.status, data);
  } catch (err) {
    console.error("Self Webhook Error:", err);
  }
}

runTests();
