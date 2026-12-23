/** The JSON of each `data:` line that arrives, as soon as it is complete. */
export async function* readEvents(
  body: ReadableStream<Uint8Array>,
): AsyncGenerator<unknown> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let rest = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return;
      // A line, or even a letter, can come cut in two.
      const lines = (rest + decoder.decode(value, { stream: true })).split(
        '\n',
      );
      rest = lines.pop()!;
      for (const line of lines)
        if (line.startsWith('data: ')) yield JSON.parse(line.slice(6));
    }
  } finally {
    void reader.cancel().catch(() => {});
  }
}
