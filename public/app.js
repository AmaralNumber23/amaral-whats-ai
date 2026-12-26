const $ = (id) => document.getElementById(id);
let token = "",
  state;
async function api(path, body) {
  const r = await fetch(
    "/api/" + path,
    body === undefined
      ? {}
      : {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-local-token": token },
          body: JSON.stringify(body),
        },
  );
  if (!r.ok) {
    const detail = await r.json().catch(() => ({}));
    throw Error(detail.error || "Falha HTTP " + r.status);
  }
  return r.json();
}
function report(s) {
  $("status").textContent = s;
}
async function run(fn) {
  try {
    await fn();
    report("Operação concluída.");
  } catch (e) {
    report(e.message);
  }
}
function render() {
  const root = $("inbox");
  root.replaceChildren();
  if (!state.inbox?.length) {
    root.textContent = "Nenhuma mensagem recebida. Confira a conexão e os contatos autorizados.";
    return;
  }
  for (const m of state.inbox || []) {
    if (![m.from, m.body, m.state].join(" ").toLowerCase().includes($("search").value.toLowerCase())) continue;
    const a = document.createElement("article");
    for (const t of [m.from + " · " + m.state, m.body]) {
      const p = document.createElement("p");
      p.textContent = t;
      a.append(p);
    }
    if (m.state === "Enviado" && m.sentBody) {
      const p = document.createElement("p");
      p.className = "sent-reply";
      p.textContent = (state.simulation ? "Resposta simulada: " : "Resposta enviada: ") + m.sentBody;
      a.append(p);
    }
    if (m.state === "Aguardando aprovação") {
      const edit = document.createElement("textarea");
      edit.value = m.draft || "";
      edit.maxLength = 4000;
      edit.setAttribute("aria-label", "Editar resposta");
      a.append(edit);
      for (const [label, path] of [
        ["Aprovar envio", "send"],
        ["Rejeitar", "reject"],
      ]) {
        const b = document.createElement("button");
        b.textContent = label;
        b.onclick = () =>
          run(async () => {
            b.disabled = true;
            try {
              await api(path, { id: m.id, body: edit.value });
              await refresh(false);
            } finally {
              b.disabled = false;
            }
          });
        a.append(b);
      }
    }
    root.append(a);
  }
}
async function refresh(fill = true) {
  state = await api("state");
  $("ai-model").textContent = "Modelo local: " + (state.ai?.provider === "ollama" ? state.ai.model : "Ollama (laboratório)");
  $("received").textContent = state.summary.messages;
  $("pending").textContent = state.summary.pending;
  $("sent").textContent = state.summary.sent;
  $("processing").textContent = state.config.active ? (state.config.auto ? "Automático" : "Manual") : "Pausado";
  $("account").textContent = state.account
    ? [state.account.name, state.account.number ? "+" + state.account.number : "Número não disponível"]
        .filter(Boolean)
        .join(" · ")
    : "Identidade da conta não confirmada";
  renderJobs();
  $("mode").textContent = (state.simulation ? "Simulação" : "Produção") + " · " + state.status;
  const connection = state.connection;
  $("connect").disabled = connection.active;
  $("disconnect").hidden = !connection.active;
  $("detail").textContent = connection.detail;
  $("version").textContent = `v${state.version}${state.commit ? " (" + state.commit + ")" : ""}`;
  $("connect").textContent = state.simulation
    ? "Habilitar e conectar WhatsApp"
    : state.status === "Conectado"
      ? "WhatsApp conectado"
      : "Conectar WhatsApp pessoal";
  $("qr").hidden = !state.qr;
  if (state.qr && state.qr.startsWith("data:image/png;base64,")) $("qr").src = state.qr;
  else $("qr").removeAttribute("src");
  if (fill) {
    $("active").checked = state.config.active;
    $("auto").checked = state.config.auto;
    $("contacts").value = state.config.contacts.join("\n");
    $("style").value = state.config.style.slice(0, 5000);
  }
  if (!$("inbox").contains(document.activeElement)) render();
}
$("theme").onclick = () => document.body.classList.toggle("light");
$("search").oninput = () => {
  if (state) render();
};
$("refresh").onclick = () => run(() => refresh(false));
$("stop").onclick = () =>
  run(async () => {
    await api("stop", {});
    await refresh();
  });
$("disconnect").onclick = () =>
  run(async () => {
    await api("disconnect", {});
    await refresh(false);
  });
$("connect").onclick = () =>
  run(async () => {
    if (state.simulation) {
      if (!confirm("Habilitar conexão real com seu WhatsApp? O envio continuará sujeito à aprovação.")) return;
      await api("live", { confirm: true });
    }
    await api("connect", {});
    await refresh(false);
  });
$("config").onsubmit = (e) => {
  e.preventDefault();
  run(async () => {
    if ($("auto").checked && !confirm("Autorizar respostas reais automáticas aos contatos pessoais listados?")) return;
    await api("config", {
      active: $("active").checked,
      auto: $("auto").checked,
      confirmAuto: $("auto").checked,
      contacts: $("contacts")
        .value.split("\n")
        .map((x) => x.trim())
        .filter(Boolean),
      style: $("style").value,
    });
    await refresh();
  });
};
let labHistory = [];
let labBusy = false;
$("recommended-style").onclick = () => {
  if (state) $("style").value = state.recommendedStyle;
};
$("lab-reset").onclick = () => {
  if (labBusy) return;
  labHistory = [];
  $("lab-history").replaceChildren();
  $("answer").textContent = "";
  $("message").value = "";
  $("message").focus();
};
$("lab").onsubmit = (e) => {
  e.preventDefault();
  if (labBusy) return;
  const message = $("message").value.trim();
  if (!message) return;
  labBusy = true;
  $("lab-send").disabled = $("lab-reset").disabled = true;
  run(async () => {
    $("answer").textContent = "Gerando resposta contextual…";
    try {
      const {answer} = await api("ai-test", {message, history:labHistory, style:$("style").value});
      labHistory.push({received:message,sent:answer});
      labHistory = labHistory.slice(-12);
      const entry = document.createElement("article");
      const received = document.createElement("p");
      received.textContent = "Contato: " + message;
      const sent = document.createElement("p");
      sent.className = "sent-reply";
      sent.textContent = "IA: " + answer;
      entry.append(received,sent);
      $("lab-history").append(entry);
      $("answer").textContent = "";
      $("message").value = "";
    } catch (e) {
      $("answer").textContent = "Não foi possível gerar uma resposta válida. " + e.message;
      throw e;
    } finally {
      labBusy = false;
      $("lab-send").disabled = $("lab-reset").disabled = false;
    }
  });
};
run(async () => {
  token = (await api("session")).token;
  await refresh();
});
function renderJobs() {
  const root = $("jobs");
  root.replaceChildren();
  for (const j of state.jobs || []) {
    const a = document.createElement("article");
    a.textContent = j.to + " · " + new Date(j.due).toLocaleString("pt-BR") + " · " + j.state + "\n" + j.body;
    for (const [label, path, show] of [
      ["Aprovar", "approve", j.state === "pending"],
      ["Cancelar", "cancel", ["pending", "approved"].includes(j.state)],
    ])
      if (show) {
        const b = document.createElement("button");
        b.textContent = label;
        b.onclick = () =>
          run(async () => {
            await api("jobs/" + path, { id: j.id });
            await refresh(false);
          });
        a.append(b);
      }
    root.append(a);
  }
}
$("job").onsubmit = (e) => {
  e.preventDefault();
  run(async () => {
    await api("jobs", {
      channel: $("channel").value,
      to: $("recipient").value,
      body: $("jobbody").value,
      due: new Date($("due").value).getTime(),
    });
    await refresh(false);
  });
};
$("auditrefresh").onclick = () =>
  run(async () => {
    const logs = await api("audit");
    const root = $("audit");
    root.replaceChildren();
    for (const log of logs) {
      const p = document.createElement("p");
      p.textContent = new Date(log.created).toLocaleString("pt-BR") + " · " + log.route + " · " + log.status;
      root.append(p);
    }
  });
let polling = false;
setInterval(async () => {
  if (!token || polling || document.hidden || $("inbox").contains(document.activeElement)) return;
  polling = true;
  try {
    await refresh(false);
  } catch (e) {
    report("Conexão local indisponível: " + e.message);
  } finally {
    polling = false;
  }
}, 5000);
