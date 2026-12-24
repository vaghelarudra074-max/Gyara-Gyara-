/* ==========================================================================
   GYARA GYARA — Contact Form Submission
   Validates inputs client-side and submits to Supabase `contact_messages`.
   NOTE: Requires the `contact_messages` table with RLS insert policy.
   ========================================================================== */

(function () {
  const form = document.getElementById('contactForm');
  const submitBtn = document.getElementById('ctSubmitBtn');
  const feedback = document.getElementById('ctFeedback');
  if (!form || !submitBtn || !feedback) return;

  let isSubmitting = false;

  function showFeedback(msg, ok = false) {
    feedback.textContent = msg;
    feedback.className = `ct-feedback${ok ? ' ct-feedback--ok' : ''}`;
    feedback.hidden = false;
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    const fullName = (document.getElementById('ctName').value || '').trim();
    const email = (document.getElementById('ctEmail').value || '').trim();
    const phone = (document.getElementById('ctPhone').value || '').trim();
    const subject = (document.getElementById('ctSubject').value || 'General Enquiry').trim();
    const message = (document.getElementById('ctMessage').value || '').trim();

    if (!fullName || fullName.length < 2) {
      showFeedback('Please enter your full name.');
      return;
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showFeedback('Please enter a valid email address.');
      return;
    }
    if (!message || message.length < 10) {
      showFeedback('Please enter a message of at least 10 characters.');
      return;
    }

    isSubmitting = true;
    submitBtn.disabled = true;
    submitBtn.textContent = 'Sending…';
    feedback.hidden = true;

    try {
      const sb = window.GyaraDB && window.GyaraDB.getClient();
      if (!sb) throw new Error('Backend connection unavailable. Please try again later.');

      const { error } = await sb.from('contact_messages').insert({
        full_name: fullName,
        email,
        phone: phone || null,
        subject,
        message,
        status: 'new',
      });

      if (error) {
        throw new Error('Could not send your message right now. Please email hello11.11india@gmail.com directly.');
      }

      form.reset();
      showFeedback('Thank you! Your enquiry has been received. Our team will get back to you soon.', true);
    } catch (err) {
      showFeedback(err.message || 'Unable to send your message. Please try again.');
    } finally {
      isSubmitting = false;
      submitBtn.disabled = false;
      submitBtn.textContent = 'Send Message';
    }
  });
})();
