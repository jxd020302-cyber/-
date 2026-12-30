(() => {
  const form = document.querySelector('[data-inquiry-form]');
  if (!form) return;
  const output = document.querySelector('[data-brief-output]');
  const drawing = form.elements.drawing;
  const status = form.querySelector('[role="status"]');
  const email = form.querySelector('[data-inquiry-email]');
  const button = form.querySelector('[type="submit"]');
  const subject = encodeURIComponent('MUNAIGE Doors · Project inquiry');
  const fields = ['company', 'contact', 'email', 'country', 'port', 'message'];
  let previousText;
  let previousFile;
  let requestId;
  let pending = false;

  function refresh() {
    const contact = fields.map(key => form.elements[key]).filter(field => field.value.trim())
      .map(field => field.labels[0].textContent.trim() + ': ' + field.value.trim());
    const text = [output.value, '', ...contact].join('\n');
    const file = drawing.files[0];
    email.href = 'mailto:' + form.dataset.recipient + '?subject=' + subject + '&body=' + encodeURIComponent(text);
    // A restored page or another tab can signal a refresh without changing the submission.
    if (text === previousText && file === previousFile) return;
    previousText = text;
    previousFile = file;
    requestId = crypto.randomUUID?.();
    status.textContent = pending ? 'The earlier version is being submitted. Your edits have not been sent.' : '';
    if (!requestId) status.textContent = 'Use the email link to send this inquiry from your browser.';
  }

  form.addEventListener('input', refresh);
  drawing.addEventListener('change', refresh);
  window.addEventListener('entry-door-brief-change', () => queueMicrotask(refresh));
  email.addEventListener('click', () => {
    refresh();
    status.textContent = 'Continue in your email app. Attach any drawings there and send when ready.';
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    refresh();
    if (pending || !requestId || !form.reportValidity()) return;
    if (drawing.files[0]?.size > 8 * 1024 * 1024) {
      status.textContent = 'Choose a drawing up to 8 MB.';
      return;
    }
    const sentId = requestId;
    const data = new FormData(form);
    data.set('brief', [output.value, form.elements.message.value.trim()].filter(Boolean).join('\n\n'));
    data.set('requestId', sentId);
    pending = true;
    button.disabled = true;
    status.textContent = 'Submitting your inquiry…';
    try {
      const reply = await fetch(form.action, { method: 'POST', body: data });
      const result = await reply.json();
      if (!reply.ok || result.id !== sentId) throw Error(result.error || 'Please retry or email your inquiry.');
      status.textContent = requestId === sentId
        ? 'Inquiry received. Your reference is ' + sentId + '. Our team can reply to the email address you supplied.'
        : 'Previous version received under ' + sentId + '. Your latest edits have not been sent.';
    } catch (error) {
      const reason = error instanceof SyntaxError ? 'Please use the email link or try again.' : error.message;
      status.textContent = requestId === sentId
        ? 'Submission could not be confirmed. ' + reason
        : 'The previous submission could not be confirmed. Your latest edits have not been sent.';
    } finally {
      pending = false;
      button.disabled = false;
    }
  });
  refresh();
  button.disabled = !requestId;
})();
