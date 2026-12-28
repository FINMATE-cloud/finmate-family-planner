'use strict';

function esc(str) {
  return String(str === null || str === undefined ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function wrapLayout({ title, preheader, bodyHtml, supportContact }) {
  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(title)}</title>
</head>
<body style="margin:0; padding:0; background:#FBF9F4; font-family:'Plus Jakarta Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif; color:#262422;">
  <div style="display:none; max-height:0; overflow:hidden; opacity:0;">${esc(preheader || title)}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#FBF9F4; padding:28px 14px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px; background:#FFFFFF; border:1px solid #E6DDD0; border-radius:16px; overflow:hidden;">
          <tr>
            <td style="background:#3B2F26; padding:24px 28px;">
              <div style="font-family:Georgia,serif; font-size:22px; font-weight:700; letter-spacing:0.06em; color:#FBF9F4;">FINMATE</div>
              <div style="font-size:12px; color:#D7B67E; margin-top:4px;">Family Goal Planner by @aleriska</div>
            </td>
          </tr>
          <tr>
            <td style="padding:28px; font-size:15px; line-height:1.65; color:#262422;">
              ${bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="background:#F3EEE5; padding:18px 28px; border-top:1px solid #E6DDD0; font-size:12px; color:#6C655D; line-height:1.5;">
              <div><strong>FINMATE – Family Goal Planner by @aleriska</strong></div>
              <div>Plan Together. Grow Together. Build Your Future.</div>
              <div style="margin-top:6px;">Butuh bantuan? Hubungi kami di <strong>${esc(supportContact)}</strong></div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function ctaButton(label, href) {
  return `<div style="margin:24px 0;">
    <a href="${esc(href)}" style="display:inline-block; background:#3B2F26; color:#FFFFFF; text-decoration:none; font-weight:600; font-size:14px; padding:12px 22px; border-radius:8px;">
      ${esc(label)}
    </a>
  </div>`;
}

function emailVerificationTemplate({ displayName, verifyUrl, expiresHours, supportContact }) {
  const name = displayName ? `Halo ${esc(displayName)},` : 'Halo,';
  const subject = 'Verifikasi Email Akun FINMATE Anda';
  const html = wrapLayout({
    title: subject,
    preheader: 'Satu langkah lagi untuk mengaktifkan email akun FINMATE Anda.',
    supportContact,
    bodyHtml: `
      <p style="margin:0 0 14px;">${name}</p>
      <p style="margin:0 0 14px;">Terima kasih telah mendaftar di <strong>FINMATE – Family Goal Planner</strong>. Silakan verifikasi alamat email Anda dengan mengklik tombol di bawah ini:</p>
      ${ctaButton('Verifikasi Email Saya', verifyUrl)}
      <p style="margin:0 0 10px; font-size:13px; color:#6C655D;">Tautan ini berlaku selama <strong>${esc(expiresHours)} jam</strong> dan hanya dapat digunakan satu kali.</p>
      <p style="margin:0; font-size:12px; color:#6C655D;">Jika Anda tidak merasa mendaftar di FINMATE, abaikan email ini.</p>
    `
  });
  const text = `${displayName ? 'Halo ' + displayName : 'Halo'},\n\nSilakan verifikasi email akun FINMATE Anda melalui tautan berikut (berlaku ${expiresHours} jam):\n${verifyUrl}\n\nBantuan: ${supportContact}`;
  return { subject, html, text };
}

function passwordResetTemplate({ displayName, resetUrl, expiresMinutes, supportContact }) {
  const name = displayName ? `Halo ${esc(displayName)},` : 'Halo,';
  const subject = 'Permintaan Reset Password FINMATE';
  const html = wrapLayout({
    title: subject,
    preheader: 'Tautan reset password akun FINMATE Anda.',
    supportContact,
    bodyHtml: `
      <p style="margin:0 0 14px;">${name}</p>
      <p style="margin:0 0 14px;">Kami menerima permintaan untuk mengatur ulang password akun FINMATE Anda. Klik tombol di bawah ini untuk membuat password baru:</p>
      ${ctaButton('Atur Ulang Password', resetUrl)}
      <p style="margin:0 0 10px; font-size:13px; color:#6C655D;">Tautan berlaku selama <strong>${esc(expiresMinutes)} menit</strong> dan hanya sekali pakai. Setelah password berhasil diubah, seluruh sesi login lama akan otomatis dicabut demi keamanan.</p>
      <p style="margin:0; font-size:12px; color:#6C655D;">Jika Anda tidak meminta reset password, abaikan email ini — akun Anda tetap aman.</p>
    `
  });
  const text = `${displayName ? 'Halo ' + displayName : 'Halo'},\n\nAtur ulang password FINMATE Anda melalui tautan berikut (berlaku ${expiresMinutes} menit):\n${resetUrl}\n\nBantuan: ${supportContact}`;
  return { subject, html, text };
}

function coupleInvitationTemplate({ inviterName, familyName, inviteCode, invitedRole, acceptUrl, expiresDays, supportContact }) {
  const roleLabel = invitedRole === 'wife' ? 'Istri' : 'Suami';
  const subject = `Undangan Bergabung ke Workspace ${familyName || 'Keluarga'} di FINMATE`;
  const html = wrapLayout({
    title: subject,
    preheader: `${inviterName || 'Pasangan Anda'} mengundang Anda berkolaborasi di FINMATE.`,
    supportContact,
    bodyHtml: `
      <p style="margin:0 0 14px;">Halo,</p>
      <p style="margin:0 0 14px;"><strong>${esc(inviterName || 'Pasangan Anda')}</strong> mengundang Anda untuk bergabung sebagai <strong>${esc(roleLabel)}</strong> dalam Family Workspace <strong>${esc(familyName || 'Keluarga')}</strong> di FINMATE.</p>
      <div style="background:#F3EEE5; border:1px solid #D4C8B5; border-radius:10px; padding:16px; text-align:center; margin:18px 0;">
        <div style="font-size:11px; text-transform:uppercase; letter-spacing:0.08em; color:#6C655D;">Kode Undangan Pasangan (Sekali Pakai)</div>
        <div style="font-family:monospace; font-size:22px; font-weight:700; color:#3B2F26; letter-spacing:0.08em; margin-top:6px;">${esc(inviteCode)}</div>
      </div>
      ${ctaButton('Buka FINMATE & Terima Undangan', acceptUrl)}
      <p style="margin:0; font-size:13px; color:#6C655D;">Kode ini khusus untuk alamat email Anda dan berlaku selama <strong>${esc(expiresDays)} hari</strong>.</p>
    `
  });
  const text = `Halo,\n\n${inviterName || 'Pasangan Anda'} mengundang Anda bergabung sebagai ${roleLabel} ke workspace ${familyName || 'Keluarga'} di FINMATE.\n\nKode Undangan: ${inviteCode}\nBuka aplikasi: ${acceptUrl}\nBerlaku ${expiresDays} hari.\n\nBantuan: ${supportContact}`;
  return { subject, html, text };
}

function licenseNotificationTemplate({ displayName, status, licenseKey, appUrl, supportContact }) {
  const name = displayName ? `Halo ${esc(displayName)},` : 'Halo,';
  let subject = 'Pembaruan Status Lisensi FINMATE';
  let headline = '';
  let message = '';

  if (status === 'active') {
    subject = 'Lifetime License FINMATE Anda Telah Aktif!';
    headline = 'Selamat! Lisensi Lifetime Anda Kini Aktif';
    message = 'Akses penuh ke FINMATE – Family Goal Planner telah dibuka tanpa batas waktu (Lifetime) untuk Anda dan pasangan.';
  } else if (status === 'suspended') {
    subject = 'Pemberitahuan: Lisensi FINMATE Ditangguhkan Sementara';
    headline = 'Lisensi Anda Ditangguhkan Sementara';
    message = 'Akses cloud workspace FINMATE Anda saat ini sedang ditangguhkan sementara oleh admin. Silakan hubungi tim bantuan kami untuk informasi lebih lanjut.';
  } else {
    subject = 'Pemberitahuan: Lisensi FINMATE Dicabut';
    headline = 'Lisensi Anda Telah Dicabut';
    message = 'Lisensi FINMATE Anda telah dicabut oleh admin sehingga akses cloud tidak lagi aktif. Hubungi tim bantuan jika Anda merasa ini keliru.';
  }

  const html = wrapLayout({
    title: subject,
    preheader: headline,
    supportContact,
    bodyHtml: `
      <p style="margin:0 0 12px;">${name}</p>
      <h2 style="font-family:Georgia,serif; font-size:20px; color:#3B2F26; margin:0 0 12px;">${esc(headline)}</h2>
      <p style="margin:0 0 14px;">${esc(message)}</p>
      <div style="background:#F3EEE5; border:1px solid #E6DDD0; border-radius:10px; padding:12px 16px; font-size:13px; margin:16px 0;">
        <div><strong>License Key:</strong> <span style="font-family:monospace;">${esc(licenseKey || '—')}</span></div>
        <div><strong>Status:</strong> ${esc(String(status).toUpperCase())}</div>
      </div>
      ${status === 'active' ? ctaButton('Buka FINMATE Sekarang', appUrl) : ''}
    `
  });
  const text = `${displayName ? 'Halo ' + displayName : 'Halo'},\n\n${headline}\n${message}\nLicense Key: ${licenseKey || '-'}\nStatus: ${status}\n\nBantuan: ${supportContact}`;
  return { subject, html, text };
}

module.exports = {
  emailVerificationTemplate,
  passwordResetTemplate,
  coupleInvitationTemplate,
  licenseNotificationTemplate
};
