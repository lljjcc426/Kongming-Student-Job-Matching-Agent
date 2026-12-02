import { useState } from "react";
import JSZip from "jszip";
import type { StructuredResume } from "../modelParsers";

function resumeSource(resume: StructuredResume) {
  const escape = (text: string) => text.replace(/[\\{}%&#$_^~]/g, c => ({
    "\\": "\\textbackslash{}", "^": "\\textasciicircum{}", "~": "\\textasciitilde{}",
  }[c] ?? "\\" + c));
  const sections = [
    ["个人信息", resume.basicInfo], ["求职意向", resume.targetRoles], ["个人总结", [resume.summary]],
    ["教育经历", resume.education], ["实习经历", resume.internships], ["项目经历", resume.projects],
    ["校园经历", resume.campus], ["专业技能", resume.skills], ["荣誉与证书", [...new Set([...resume.honors, ...resume.competitions, ...resume.certificates])]],
    ["语言能力", resume.languages], ["个人链接", resume.socialAccounts],
  ] as const;
  return ["% !TeX program = xelatex", "\\documentclass[UTF8,a4paper]{ctexart}", "\\usepackage[margin=22mm]{geometry}",
    "\\begin{document}", "\\pagestyle{empty}", `{\\LARGE ${escape(resume.name || "个人简历")}}\\par`,
    ...sections.filter(([, items]) => items.some(Boolean)).map(([name, items]) =>
      `\\section*{${name}}\n${items.filter(Boolean).map(escape).join("\\par\n")}`),
    "\\end{document}"].join("\n\n");
}

type Project = Record<string, string | File>;

export default function TexWorkspace({resume}: {resume: StructuredResume}) {
  const [files, setFiles] = useState<Project>(() => ({"main.tex": resumeSource(resume)}));
  const [active, setActive] = useState("main.tex");
  const [message, setMessage] = useState("");
  const editable = Object.keys(files).filter(key => typeof files[key] === "string");
  async function load(list: FileList | null) {
    if (!list?.length) return;
    const project: Project = {};
    for (const file of Array.from(list)) {
      const name = file.webkitRelativePath.split("/").slice(1).join("/") || file.name;
      if (name.split("/").some(part => part.startsWith("."))) continue;
      project[name] = /\.(tex|cls|sty|bib|bst|txt)$/i.test(name) ? await file.text() : file;
    }
    const main = Object.keys(project).find(key => key === "main.tex") || Object.keys(project).find(key => /\.tex$/i.test(key));
    if (!main) {setMessage("工程中没有找到 .tex 文件。"); return;}
    setFiles(project);
    setActive(main);
    setMessage("");
  }
  async function exportProject(overleaf: boolean) {
    const zip = new JSZip();
    for (const [name, value] of Object.entries(files)) zip.file(name, value);
    if (overleaf) {
      const form = document.createElement("form");
      form.method = "POST"; form.target = "_blank"; form.rel = "noopener";
      form.action = "https://www.overleaf.com/docs";
      const input = document.createElement("input");
      input.name = "snip_uri";
      input.value = "data:application/zip;base64," + await zip.generateAsync({type: "base64"});
      form.append(input);
      document.body.append(form);
      form.submit();
      form.remove();
    } else {
      const url = URL.createObjectURL(await zip.generateAsync({type: "blob"}));
      const link = document.createElement("a");
      link.href = url; link.download = "resume.zip"; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  }
  return <section aria-label="LaTeX 工程编辑器">
    <div className="tex-actions">
      <label>导入 .tex<input type="file" accept=".tex" onChange={e => void load(e.target.files)} /></label>
      <label>导入文件夹<input type="file" multiple ref={el => el?.setAttribute("webkitdirectory", "")} onChange={e => void load(e.target.files)} /></label>
      <button onClick={() => void exportProject(false)}>下载工程</button>
      <button onClick={() => void exportProject(true)}>发送至 Overleaf 编译 PDF ↗</button>
    </div>
    <p>工程在当前页面编辑，离开前请下载保存。</p>
    <select aria-label="工程文件" value={active} onChange={e => setActive(e.target.value)}>{editable.map(name => <option key={name}>{name}</option>)}</select>
    <textarea aria-label="LaTeX 源码" spellCheck={false} value={String(files[active])} onChange={e => setFiles({...files, [active]: e.target.value})}/>
    {message && <p role="status">{message}</p>}
  </section>;
}
