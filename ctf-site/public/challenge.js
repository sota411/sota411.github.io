const form = document.querySelector('#flag-form');
const input = document.querySelector('#flag');
const submit = document.querySelector('#submit');
const result = document.querySelector('#result');
const solution = document.querySelector('#solution');

// 学習用の照合。得点や賞品を保護する用途には使わない。
const flagDigest = '8ba8b54be02740b05a930d623cb8a49c992ed61e1e5c88be058ea33a2d5857cf';
submit.disabled = false;
form.addEventListener('submit', async event => {
  event.preventDefault();
  const flag = input.value.trim();
  solution.hidden = true;
  result.classList.remove('correct');
  if (!flag) {
    result.textContent = '見つけたフラグを入力してください。';
    input.setAttribute('aria-invalid', 'true');
    input.focus();
    return;
  }
  submit.disabled = true;
  input.disabled = true;
  result.textContent = '照合しています…';
  try {
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(flag));
    const digest = Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
    const correct = digest === flagDigest;
    input.setAttribute('aria-invalid', String(!correct));
    result.textContent = correct ? '正解です！ 最後の受信記録を見つけました。' : 'フラグが一致しません。大文字・小文字と記号を確認して、もう一度試してください。';
    result.classList.toggle('correct', correct);
    solution.hidden = !correct;
    if (correct) document.querySelector('#success-title').focus({ preventScroll: true });
  } catch (error) {
    result.textContent = '回答を照合できませんでした。ページを再読み込みして、もう一度送信してください。';
    console.error('フラグ照合に失敗しました。', error);
  } finally {
    submit.disabled = false;
    input.disabled = false;
  }
});

const decodeForm = document.querySelector('#decode-form');
const encoded = document.querySelector('#encoded');
const decoded = document.querySelector('#decoded');
document.querySelector('#decode').disabled = false;
decodeForm.addEventListener('submit', event => {
  event.preventDefault();
  const value = encoded.value.trim();
  if (!value) {
    decoded.textContent = '記録の文字列を貼り付けてください。';
    encoded.focus();
    return;
  }
  try {
    decoded.textContent = atob(value);
  } catch (error) {
    if (error.name !== 'InvalidCharacterError') throw error;
    decoded.textContent = 'Base64として読めません。payloadの後ろの文字列だけを貼り付けてください。';
  }
});
