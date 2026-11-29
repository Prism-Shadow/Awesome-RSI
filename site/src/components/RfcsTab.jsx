import { prs as rawPrRecords } from "virtual:awesome-rsi-rfc-prs";
import PageHead from "./PageHead.jsx";
import { TAB_PATHS, rfcPath } from "../lib/navigation.js";

const REPO_URL = "https://github.com/Prism-Shadow/awesome-rsi";

const rfcFiles = import.meta.glob("../../../rfcs/RFC-*.md", {
  query: "?raw",
  import: "default",
  eager: true,
});

const COPY = {
  en: {
    title: "Design RFCs",
    description:
      "Taxonomy contracts, dataset schemas, and architectural invariants for Awesome RSI — managed with artspec.",
    emptyTitle: "No landed RFCs yet",
    emptyBody:
      "Start the first proposal from rfcs/TEMPLATE.md using the bundled artspec-rfcs skill under .agents/skills/artspec-rfcs/.",
    openProposals: "Open & Draft PRs",
    landed: "Landed RFCs",
    backToIndex: "← All RFCs",
    version: "Version",
    updated: "Updated",
    latestPr: "Latest PR",
    noneYet: "None yet",
    viewSource: "View on GitHub",
    proposeRfc: "Authoring guide (artspec-rfcs)",
  },
  zh: {
    title: "设计 RFC",
    description: "Awesome RSI 的分类契约、数据规范与架构不变量——由 artspec 统一管理。",
    emptyTitle: "尚无已合入的 RFC",
    emptyBody:
      "可从 rfcs/TEMPLATE.md 起草首个提案，并配合仓库内置的 .agents/skills/artspec-rfcs/ Skill 撰写与校验。",
    openProposals: "评审中 / 草稿 PR",
    landed: "已合入 RFC",
    backToIndex: "← 返回全部 RFC",
    version: "当前版本",
    updated: "更新时间",
    latestPr: "最新 PR",
    noneYet: "暂无",
    viewSource: "在 GitHub 查看",
    proposeRfc: "查看写作规范（artspec-rfcs）",
  },
};

function parseHeaderFields(raw) {
  const fields = [];
  for (const line of raw.replace(/\r\n/g, "\n").split("\n")) {
    if (/^##\s/.test(line)) break;
    const m = /^\s*[-*]\s*([^:：\n]+?)\s*[:：]\s*(.+?)\s*$/.exec(line);
    if (!m) continue;
    const label = m[1].replace(/^\*\*|\*\*$/g, "").trim();
    const val = m[2].trim();
    const code = /^`([^`]+)`$/.exec(val);
    fields.push({ label, value: code ? code[1] : val, code: Boolean(code) });
  }
  return fields;
}

function highestVersion(raw) {
  const cleaned = raw.replace(/<!--[\s\S]*?-->/g, "").replace(/\r\n/g, "\n");
  const idx = cleaned.search(/^##\s+(?:Changes|变更记录)\s*$/m);
  if (idx < 0) return undefined;
  const section = cleaned.slice(idx).split(/\n##\s/)[0] ?? "";
  const m = /^###\s+(v\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)\s*$/m.exec(section);
  return m?.[1];
}

function buildEntries(lang) {
  const byId = new Map();
  for (const [path, raw] of Object.entries(rfcFiles)) {
    const file = path.slice(path.lastIndexOf("/") + 1);
    const m = /^(RFC-(\d{4})-[a-z0-9-]+?)(?:\.(zh))?\.md$/i.exec(file);
    if (!m) continue;
    const id = m[1];
    const number = `RFC-${m[2]}`;
    const isZh = Boolean(m[3]);
    const item = byId.get(id) ?? { id, slug: id.toLowerCase(), number };
    const title = (/^#\s+(.+)$/m.exec(raw)?.[1] ?? id).trim();
    item[isZh ? "zh" : "en"] = { file, raw, title };
    byId.set(id, item);
  }
  const prs = Array.isArray(rawPrRecords) ? rawPrRecords : [];
  const landed = [...byId.values()]
    .sort((a, b) => a.number.localeCompare(b.number))
    .map((item) => {
      const doc = (lang === "zh" ? item.zh : item.en) ?? item.en ?? item.zh;
      const related = prs.filter((pr) =>
        (pr.rfcs ?? []).some((r) => r.id === item.id || r.number === item.number),
      );
      const latestPr =
        [...related].reverse().find((pr) => pr.status === "merged") ??
        [...related].reverse().find((pr) => pr.status === "open" || pr.status === "draft") ??
        related.at(-1);
      const updatedAt = related
        .filter((pr) => pr.status !== "closed")
        .map((pr) => (pr.mergedAt ?? pr.createdAt ?? "").slice(0, 10))
        .filter(Boolean)
        .sort()
        .at(-1);
      return {
        ...item,
        doc,
        title: doc.title,
        fields: parseHeaderFields(doc.raw),
        version: highestVersion(doc.raw) ?? (item.en ? highestVersion(item.en.raw) : undefined),
        updatedAt,
        latestPr,
      };
    });

  const openPrs = [];
  for (const pr of prs) {
    if (pr.status !== "open" && pr.status !== "draft") continue;
    for (const ref of pr.rfcs ?? []) {
      if (byId.has(ref.id)) continue;
      openPrs.push({
        id: ref.id,
        number: ref.number,
        title: lang === "zh" ? (ref.titleZh ?? ref.title) : ref.title,
        version: ref.version,
        pr,
      });
    }
  }
  return { landed, openPrs };
}

function renderMarkdownBlocks(raw) {
  const body = raw
    .replace(/\r\n/g, "\n")
    .replace(/^#\s+.+\n+/, "")
    .replace(/^\[(?:中文版|English)\]\([^)\n]+\.md\)\n+/m, "")
    .replace(/<!--[\s\S]*?-->/g, "");
  const firstHeading = body.search(/^##\s/m);
  const content = firstHeading >= 0 ? body.slice(firstHeading) : body;
  const blocks = content.trim().split(/\n{2,}/);
  return blocks.map((block, idx) => {
    const trimmed = block.trim();
    if (trimmed.startsWith("### ")) {
      return <h3 key={idx} style={{ marginTop: "1.25rem", marginBottom: "0.4rem" }}>{trimmed.slice(4)}</h3>;
    }
    if (trimmed.startsWith("## ")) {
      return <h2 key={idx} style={{ marginTop: "1.75rem", marginBottom: "0.5rem" }}>{trimmed.slice(3)}</h2>;
    }
    if (trimmed.startsWith("> ")) {
      return (
        <blockquote
          key={idx}
          style={{
            margin: "0.75rem 0",
            padding: "0.5rem 1rem",
            borderLeft: "3px solid var(--accent, #2563eb)",
            opacity: 0.92,
          }}
        >
          {trimmed.replace(/^>\s?/gm, "")}
        </blockquote>
      );
    }
    if (/^[-*]\s/.test(trimmed)) {
      const items = trimmed.split("\n").map((l) => l.replace(/^[-*]\s+/, ""));
      return (
        <ul key={idx} style={{ paddingLeft: "1.25rem", margin: "0.5rem 0" }}>
          {items.map((it, i) => (
            <li key={i} style={{ marginBottom: "0.25rem" }}>{it}</li>
          ))}
        </ul>
      );
    }
    return <p key={idx} style={{ margin: "0.6rem 0", lineHeight: 1.65 }}>{trimmed}</p>;
  });
}

export default function RfcsTab({ lang = "en", slug }) {
  const copy = COPY[lang] ?? COPY.en;
  const { landed, openPrs } = buildEntries(lang);

  if (slug) {
    const entry = landed.find((item) => item.slug === slug.toLowerCase());
    if (!entry) {
      return (
        <section>
          <PageHead title={copy.title} description={copy.emptyTitle}>
            <a className="detail-action" href={TAB_PATHS.rfcs}>{copy.backToIndex}</a>
          </PageHead>
        </section>
      );
    }
    return (
      <article style={{ maxWidth: "48rem" }}>
        <p style={{ marginBottom: "1rem" }}>
          <a href={TAB_PATHS.rfcs}>{copy.backToIndex}</a>
        </p>
        <PageHead title={entry.title} description={entry.doc.file}>
          <a
            className="detail-action"
            href={`${REPO_URL}/blob/main/rfcs/${entry.doc.file}`}
            target="_blank"
            rel="noreferrer"
          >
            {copy.viewSource}
          </a>
        </PageHead>
        <dl
          style={{
            display: "grid",
            gridTemplateColumns: "auto minmax(0, 1fr)",
            gap: "0.35rem 1.25rem",
            fontSize: "0.875rem",
            margin: "1.25rem 0 1.75rem",
            padding: "0.85rem 1rem",
            border: "1px solid var(--border, rgba(128,128,128,0.22))",
            borderRadius: "0.5rem",
          }}
        >
          {entry.fields.map((f) => (
            <div key={f.label} style={{ display: "contents" }}>
              <dt style={{ opacity: 0.65 }}>{f.label}</dt>
              <dd style={{ margin: 0 }}>{f.code ? <code>{f.value}</code> : f.value}</dd>
            </div>
          ))}
          <dt style={{ opacity: 0.65 }}>{copy.version}</dt>
          <dd style={{ margin: 0 }}><code>{entry.version ?? "—"}</code></dd>
          <dt style={{ opacity: 0.65 }}>{copy.updated}</dt>
          <dd style={{ margin: 0 }}>{entry.updatedAt ?? "—"}</dd>
          <dt style={{ opacity: 0.65 }}>{copy.latestPr}</dt>
          <dd style={{ margin: 0 }}>
            {entry.latestPr ? (
              <a href={entry.latestPr.url} target="_blank" rel="noreferrer">
                #{entry.latestPr.number}
              </a>
            ) : (
              copy.noneYet
            )}
          </dd>
        </dl>
        <div>{renderMarkdownBlocks(entry.doc.raw)}</div>
      </article>
    );
  }

  return (
    <section>
      <PageHead title={copy.title} description={copy.description}>
        <a
          className="detail-action"
          href={`${REPO_URL}/blob/main/rfcs/README.md`}
          target="_blank"
          rel="noreferrer"
        >
          {copy.proposeRfc}
        </a>
      </PageHead>

      {landed.length === 0 && openPrs.length === 0 ? (
        <div
          style={{
            marginTop: "1.5rem",
            padding: "1.25rem 1.5rem",
            border: "1px solid var(--border, rgba(128,128,128,0.22))",
            borderRadius: "0.5rem",
          }}
        >
          <h2 style={{ margin: "0 0 0.4rem", fontSize: "1.05rem" }}>{copy.emptyTitle}</h2>
          <p style={{ margin: 0, opacity: 0.8 }}>{copy.emptyBody}</p>
        </div>
      ) : (
        <div style={{ marginTop: "1.5rem", display: "grid", gap: "1.5rem" }}>
          {landed.length > 0 && (
            <div>
              <h2>{copy.landed}</h2>
              <ul style={{ listStyle: "none", padding: 0, display: "grid", gap: "0.6rem" }}>
                {landed.map((entry) => (
                  <li
                    key={entry.id}
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "baseline",
                      gap: "0.6rem",
                      padding: "0.75rem 1rem",
                      border: "1px solid var(--border, rgba(128,128,128,0.22))",
                      borderRadius: "0.5rem",
                    }}
                  >
                    <a href={rfcPath(entry.slug)} style={{ fontWeight: 600 }}>
                      {entry.title}
                    </a>
                    {entry.version && <code style={{ fontSize: "0.8rem" }}>{entry.version}</code>}
                    {entry.latestPr && (
                      <a
                        href={entry.latestPr.url}
                        target="_blank"
                        rel="noreferrer"
                        style={{ fontSize: "0.85rem", opacity: 0.75 }}
                      >
                        #{entry.latestPr.number}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {openPrs.length > 0 && (
            <div>
              <h2>{copy.openProposals}</h2>
              <ul style={{ listStyle: "none", padding: 0, display: "grid", gap: "0.6rem" }}>
                {openPrs.map((item) => (
                  <li
                    key={`${item.id}-${item.pr.number}`}
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "baseline",
                      gap: "0.6rem",
                      padding: "0.75rem 1rem",
                      border: "1px solid var(--border, rgba(128,128,128,0.22))",
                      borderRadius: "0.5rem",
                    }}
                  >
                    <a href={item.pr.url} target="_blank" rel="noreferrer" style={{ fontWeight: 600 }}>
                      {item.title}
                    </a>
                    <span style={{ fontSize: "0.8rem", opacity: 0.75 }}>
                      #{item.pr.number} · {item.pr.status}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
