import { message } from 'antd';
import mammoth from 'mammoth';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import * as pdfjsLib from 'pdfjs-dist';
// import { unified } from 'unified'; // ESM only?
// import remarkParse from 'remark-parse'; // ESM only?
// import { toDocx } from 'mdast2docx'; // ESM only?

// Configure pdfjs worker
// We use a CDN version to avoid bundling issues for now
pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;

export const importMarkdown = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target?.result as string);
    reader.onerror = reject;
    reader.readAsText(file);
  });
};

export const exportMarkdown = (content: string, filename: string) => {
  const blob = new Blob([content], { type: 'text/markdown' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
};

export const importDocx = async (file: File): Promise<string> => {
  const arrayBuffer = await file.arrayBuffer();
  const result = await mammoth.convertToHtml({ arrayBuffer });
  // We return HTML string. Plate can deserialize HTML if configured.
  // But PlateEditor expects Markdown.
  // We can convert HTML to Markdown if we had a converter.
  // For now, return HTML and handle in Editor (e.g. check if starts with <).
  return result.value;
};

export const exportDocx = async (content: string, filename: string) => {
  // Use a simplified approach or dynamic import if ESM needed
  try {
    const { unified } = await import('unified');
    const { default: remarkParse } = await import('remark-parse');
    const { toDocx } = await import('mdast2docx');

    const mdast = unified().use(remarkParse).parse(content);
    const buffer = await toDocx(mdast);
    const blob = new Blob([buffer as any], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  } catch (error) {
    console.error("Export DOCX failed", error);
    message.error("Export DOCX failed. Check console.");
  }
};

export const importPdf = async (file: File): Promise<string> => {
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument(arrayBuffer);
  const pdf = await loadingTask.promise;
  let text = '';
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const strings = content.items.map((item: any) => item.str);
    text += strings.join(' ') + '\n\n';
  }
  return text;
};

export const exportPdf = async (elementId: string, filename: string) => {
  const element = document.getElementById(elementId); // or pass element ref
  if (!element) return;

  const canvas = await html2canvas(element);
  const imgData = canvas.toDataURL('image/png');
  const pdf = new jsPDF('p', 'mm', 'a4');
  const imgProps = pdf.getImageProperties(imgData);
  const pdfWidth = pdf.internal.pageSize.getWidth();
  const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;

  pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
  pdf.save(filename);
};
