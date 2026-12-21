// Talks to the AI provider (Groq). Works with any OpenAI-style API.
export async function askAI(messages, { tools } = {}) {
  const { AI_API_KEY, AI_BASE_URL, AI_MODEL } = process.env;
  if (!AI_API_KEY || !AI_BASE_URL || !AI_MODEL) {
    throw new Error('AI is not configured. Set AI_API_KEY, AI_BASE_URL and AI_MODEL.');
  }

  const res = await fetch(`${AI_BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${AI_API_KEY}`,
    },
    body: JSON.stringify({
      model: AI_MODEL,
      messages,
      temperature: 0,
      ...(tools ? { tools } : {}),
    }),
  });
  
    if (res.status === 429) {
    const wait = res.headers.get('retry-after');
    const text = await res.text();
    console.warn('AI rate limit:', text.slice(0, 300)); // the backend terminal shows which limit
    throw new Error(
      wait
        ? `The AI is busy right now. Try again in ${wait} seconds.`
        : 'The AI is busy right now. Try again in a minute.'
    );
  }
  
  if (!res.ok) {
    const text = await res.text();
    const err = new Error(`AI request failed (${res.status}): ${text.slice(0, 200)}`);
    // the model made a broken tool call, the agent can ask it to try again
    err.toolFailed = text.includes('tool_use_failed');
    throw err;
  }

  const data = await res.json();
  return data.choices[0].message; // { role, content, tool_calls? }
}