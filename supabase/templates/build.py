"""Genera las plantillas de correo de Supabase Auth (ADN Music).

Uso: python supabase/templates/build.py   → escribe los .html de esta carpeta.
Cada plantilla muestra el código de 6 dígitos ({{ .Token }}) y, debajo, el enlace de siempre
({{ .ConfirmationURL }}) para que el sitio anterior, que usa enlaces, siga funcionando.
"""
from pathlib import Path

LOGO = "https://adnmusic.com.co/email/adn-music-logo.png"
HERE = Path(__file__).parent
RESET_HREF = (
    "{{ if eq .RedirectTo `https://adnmusic.com.co/restablecer` }}"
    "https://adnmusic.com.co/restablecer?token_hash={{ .TokenHash }}"
    "{{ else }}{{ .ConfirmationURL }}{{ end }}"
)
FONT = "'Helvetica Neue',Helvetica,Arial,sans-serif"
HEAVY = "'Arial Black','Helvetica Neue',Helvetica,Arial,sans-serif"


def page(preheader, eyebrow, title, intro, code_label, button, outro, href="{{ .ConfirmationURL }}"):
    code = ""
    if code_label:
        code = f"""
              <tr><td style="padding:28px 0 6px;font:700 12px/1 {FONT};letter-spacing:1.6px;text-transform:uppercase;color:#77736d;">{code_label}</td></tr>
              <tr><td style="padding:8px 0 0;">
                <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%"><tr>
                  <td align="center" style="background:#f7f4ee;border:1px solid #e6dfd2;border-radius:18px;padding:22px 12px;font:800 40px/1 'SFMono-Regular',Menlo,Consolas,'Courier New',monospace;letter-spacing:12px;color:#070707;">{{{{ .Token }}}}</td>
                </tr></table>
              </td></tr>
              <tr><td style="padding:12px 0 0;font:400 13px/1.5 {FONT};color:#77736d;">Vence en 1 hora. Escríbelo en la página donde lo pediste.</td></tr>
              <tr><td style="padding:28px 0 0;"><div style="height:1px;background:#ece6db;line-height:1px;font-size:1px;">&nbsp;</div></td></tr>
              <tr><td style="padding:24px 0 0;font:400 15px/1.6 {FONT};color:#3d3a36;">¿Prefieres un clic? También puedes usar este botón:</td></tr>"""
    return f"""<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only">
<title>{title}</title>
</head>
<body style="margin:0;padding:0;background:#f7f4ee;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">{preheader}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f7f4ee;">
  <tr><td align="center" style="padding:32px 14px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
      <tr><td style="background:#070707;border-radius:24px 24px 0 0;padding:30px 36px;">
        <img src="{LOGO}" width="200" height="22" alt="ADN Music" style="display:block;border:0;width:200px;height:auto;">
      </td></tr>
      <tr><td style="background:#ff5a00;height:5px;line-height:5px;font-size:5px;">&nbsp;</td></tr>
      <tr><td style="background:#ffffff;border-radius:0 0 24px 24px;padding:38px 36px 40px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
          <tr><td style="font:800 12px/1 {FONT};letter-spacing:2px;text-transform:uppercase;color:#ff5a00;">{eyebrow}</td></tr>
          <tr><td style="padding:14px 0 0;font:900 30px/1.05 {HEAVY};letter-spacing:-0.5px;text-transform:uppercase;color:#070707;">{title}</td></tr>
          <tr><td style="padding:16px 0 0;font:400 16px/1.6 {FONT};color:#3d3a36;">{intro}</td></tr>{code}
          <tr><td style="padding:20px 0 0;">
            <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
              <td style="background:#ff5a00;border-radius:999px;">
                <a href="{href}" style="display:inline-block;padding:15px 28px;font:800 15px/1 {FONT};color:#170800;text-decoration:none;">{button}</a>
              </td>
            </tr></table>
          </td></tr>
          <tr><td style="padding:28px 0 0;font:400 13px/1.6 {FONT};color:#77736d;">{outro}</td></tr>
        </table>
      </td></tr>
      <tr><td align="center" style="padding:24px 12px 0;font:400 12px/1.6 {FONT};color:#77736d;">
        <strong style="color:#3d3a36;">ADN Music</strong> · Academia de música online<br>
        <a href="https://adnmusic.com.co" style="color:#77736d;">adnmusic.com.co</a>
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>
"""


TEMPLATES = {
    # Supabase → Authentication → Emails → «Confirm signup»
    "confirmar-cuenta.html": dict(
        subject="Tu código para activar tu cuenta en ADN Music",
        preheader="Escribe este código de 6 dígitos para activar tu cuenta.",
        eyebrow="Bienvenido a ADN Music",
        title="Activa tu cuenta",
        intro="¡Qué bueno tenerte aquí! Escribe este código en la página de registro para activar tu cuenta y empezar a aprender.",
        code_label="Tu código",
        button="Activar mi cuenta",
        outro="Si no creaste una cuenta en ADN Music, ignora este correo: no pasará nada.",
    ),
    # «Reset password»
    "recuperar-contrasena.html": dict(
        subject="Recupera tu contraseña de ADN Music",
        preheader="Pulsa el enlace para crear una contraseña nueva.",
        eyebrow="Recuperar acceso",
        title="Crea una contraseña nueva",
        intro="Recibimos una solicitud para cambiar la contraseña de tu cuenta. Pulsa el botón y elige tu contraseña nueva. El enlace vence en 1 hora.",
        code_label=None,
        button="Crear contraseña nueva",
        outro="Si no pediste este cambio, ignora este correo. Tu contraseña actual sigue funcionando.",
        # Para adnmusic.com.co: enlace directo a /restablecer, que valida el token solo al guardar.
        # Para cualquier otro sitio del mismo proyecto: el enlace estándar de Supabase.
        href=RESET_HREF,
    ),
    # «Magic link» (entrar sin contraseña)
    "entrar-con-codigo.html": dict(
        subject="Tu código para entrar a ADN Music",
        preheader="Escribe este código de 6 dígitos para entrar a tu cuenta.",
        eyebrow="Acceso a tu cuenta",
        title="Tu código para entrar",
        intro="Escribe este código en la página de inicio de sesión para entrar a tu cuenta.",
        code_label="Tu código",
        button="Entrar a mi cuenta",
        outro="Si no intentaste entrar, ignora este correo. Nadie puede entrar sin este código.",
    ),
    # «Change email address»
    "cambiar-correo.html": dict(
        subject="Confirma tu nuevo correo en ADN Music",
        preheader="Confirma el cambio de correo de tu cuenta.",
        eyebrow="Cambio de correo",
        title="Confirma tu nuevo correo",
        intro="Pediste usar este correo en tu cuenta de ADN Music. Escribe el código o pulsa el botón para confirmarlo.",
        code_label="Tu código",
        button="Confirmar este correo",
        outro="Si no pediste este cambio, ignora este correo y tu cuenta seguirá igual.",
    ),
    # «Invite user» (el administrador invita a un maestro)
    "invitacion.html": dict(
        subject="Te invitaron a ADN Music",
        preheader="Acepta la invitación para crear tu cuenta en ADN Music.",
        eyebrow="Invitación",
        title="Te esperamos en ADN Music",
        intro="Te invitaron a unirte a la plataforma de ADN Music. Pulsa el botón para aceptar la invitación y crear tu contraseña.",
        code_label=None,
        button="Aceptar invitación",
        outro="Si no esperabas esta invitación, ignora este correo.",
    ),
}

if __name__ == "__main__":
    lines = ["# Asuntos de los correos (cópialos en Supabase junto a cada plantilla)\n"]
    for name, t in TEMPLATES.items():
        subject = t.pop("subject")
        (HERE / name).write_text(page(**t), encoding="utf-8")
        lines.append(f"- {name}: {subject}")
    (HERE / "ASUNTOS.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("ok")
