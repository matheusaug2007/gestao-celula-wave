/* ============================================
   WAVE CÉLULAS — Monitoramento de erros (Sentry)
   Carregado ANTES do script loader do Sentry (ver index.html).
   O loader chama window.sentryOnLoad assim que o SDK é baixado.

   Privacidade: este sistema guarda dados pessoais de membros.
   Nenhum dado pessoal pode ir para o Sentry:
   - sendDefaultPii desligado (sem cookies, headers de usuário)
   - Session Replay e tracing desligados (loader + taxas em 0)
   - IP: o Sentry infere o IP no servidor; ative "Prevent Storing of IP
     Addresses" nas configurações do projeto (Security & Privacy)
   - nenhum Sentry.setUser()
   - breadcrumbs de console/clique/digitação descartados
   - query string de requisições removida (Supabase usa ?email=eq.…)
   - e-mails em mensagens de erro são mascarados
   ============================================ */

(function () {
  var host = window.location.hostname;
  var isLocal = host === 'localhost' || host === '127.0.0.1' || window.location.protocol === 'file:';

  var EMAIL_RE = /[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}/g;

  function maskEmails(text) {
    return typeof text === 'string' ? text.replace(EMAIL_RE, '[email]') : text;
  }

  function stripQuery(url) {
    return typeof url === 'string' ? url.split('?')[0].split('#')[0] : url;
  }

  window.sentryOnLoad = function () {
    Sentry.init({
      dsn: 'https://40446027647e1922072e1b1ff38329be@o4512401866817536.ingest.us.sentry.io/4512522340859904',
      environment: isLocal ? 'development' : 'production',

      // Nunca enviar PII (IP, cookies, dados de usuário).
      sendDefaultPii: false,

      // Sem gravação de tela nem tracing: o app exibe dados de membros.
      replaysSessionSampleRate: 0,
      replaysOnErrorSampleRate: 0,
      tracesSampleRate: 0,

      beforeBreadcrumb: function (breadcrumb) {
        // Console, cliques e digitação podem conter nomes/e-mails de membros.
        if (
          breadcrumb.category === 'console' ||
          breadcrumb.category === 'ui.click' ||
          breadcrumb.category === 'ui.input'
        ) {
          return null;
        }
        // Requisições (Supabase): manter só o caminho, sem query string.
        if ((breadcrumb.category === 'fetch' || breadcrumb.category === 'xhr') && breadcrumb.data) {
          breadcrumb.data.url = stripQuery(breadcrumb.data.url);
        }
        return breadcrumb;
      },

      beforeSend: function (event) {
        // Garantia extra: sem identificação de usuário.
        delete event.user;

        if (event.request) {
          delete event.request.cookies;
          delete event.request.query_string;
          delete event.request.data;
          event.request.url = stripQuery(event.request.url);
        }

        event.message = maskEmails(event.message);
        if (event.exception && event.exception.values) {
          event.exception.values.forEach(function (ex) {
            ex.value = maskEmails(ex.value);
          });
        }
        return event;
      }
    });
  };
})();
