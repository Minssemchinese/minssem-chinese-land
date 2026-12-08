/* Quiz exchange v1. Bounded, dependency-free CSV and OOXML; no spreadsheet evaluation. */
((root) => {
'use strict';
const MAX_FILE = 2 * 1024 * 1024;
const MAX_XML = 12 * 1024 * 1024;
const MAX_ROWS = 1500;
const VERSION = 1;
const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true });
const questionKeys = [
  'type','slot','prompt','promptKo','promptEn','contextKo','contextEn','contextStyle','contextRole','passage','dialogue','targetWord',
  'options','optionsKo','optionsEn','answerIndex','explanationKo','explanationEn','audioDialogue','audioText',
  'skillTag','lessonTarget','pinyin','difficulty','shuffleOptions',
];
const jsonFields = new Set(['dialogue','options','optionsKo','optionsEn','audioDialogue','audioRef']);
const columns = ['version','kind','course','lesson','id','tempId','example','active',
  ...questionKeys.map(k=>k==='answerIndex'?'answer':k),'audioRef'];
const sheetNames = ['README','Questions','SimilarityRules','AnswerExposureRules','BankSettings'];
function fail(code, location) {
  throw Object.assign(new Error(code), { code, location });
}
function validObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
function checkDepth(value, depth=0) {
  if (depth > 14) fail('NESTING_LIMIT');
  if (value && typeof value === 'object') {
    for (const [key,item] of Object.entries(value)) {
      if (['__proto__','constructor','prototype'].includes(key)) fail('RESERVED_FIELD');
      checkDepth(item,depth+1);
    }
  }
}
function inspectJson(text) {
  let value;
  try { value=JSON.parse(text); } catch { fail('INVALID_JSON'); }
  checkDepth(value);
  return value;
}
function bankKey(bank) { return bank.course+'/'+bank.lesson; }
function bankId(course,lesson,location) {
  const level=String(course ?? '');
  const number=String(lesson ?? '');
  if (!/^hsk[1-6]$|^hsk79(?:expr)?$/.test(level) || !/^[1-9][0-9]{0,2}$/.test(number)) fail('INVALID_BANK',location);
  return {course:level,lesson:Number(number)};
}
function collectDocument(doc) {
  if (!validObject(doc) || doc.version!==VERSION || doc.format!=='minssem-question-bank') fail('UNSUPPORTED_FORMAT_VERSION');
  if (doc.kind==='report') fail('REPORT_NOT_IMPORTABLE');
  if (doc.kind!=='exchange' || !Array.isArray(doc.banks) || !doc.banks.length || doc.banks.length>70) fail('INVALID_BANKS');
  if (Object.keys(doc).some(k=>!['format','version','kind','banks'].includes(k))) fail('UNSUPPORTED_DOCUMENT_FIELD');
  const banks=[], errors=[], keys=new Set();
  let count=0;
  doc.banks.forEach((input,i)=>{
    const location='banks['+i+']';
    if(!validObject(input)||!Array.isArray(input.questions))fail('INVALID_BANK',location);
    if(Object.keys(input).some(k=>!['course','lesson','questions','settings','similarityRules','answerExposureRules',
      'source','publishedVersion','draftRevision'].includes(k)))fail('UNSUPPORTED_BANK_FIELD',location);
    const bank=bankId(input.course,input.lesson,location);
    const key=bankKey(bank);
    if(keys.has(key))fail('DUPLICATE_BANK',location);
    keys.add(key);
    bank.questions=input.questions;
    bank.locations=input.questions.map((_,j)=>location+'.questions['+j+']');
    for(const field of ['settings','similarityRules','answerExposureRules'])if(Object.hasOwn(input,field))bank[field]=input[field];
    count+=bank.questions.length;
    if(count>MAX_ROWS)fail('ROW_LIMIT',location);
    banks.push(bank);
  });
  return {banks,errors};
}

function csvRows(text) {
  const rows=[];
  let row=[], value='', quoted=false, quoteClosed=false, explicit=false, rowLine=1, line=1;
  function cell() {
    row.push(explicit||value!==''?value:undefined);
    value='';explicit=false;quoteClosed=false;
    if(row.length>80)fail('COLUMN_LIMIT','CSV:'+rowLine);
  }
  function endRow() {
    cell();
    rows.push({cells:row,line:rowLine});
    row=[];rowLine=line+1;
    if(rows.length>MAX_ROWS+2)fail('ROW_LIMIT','CSV:'+line);
  }
  for(let i=0;i<text.length;i++){
    const char=text[i];
    if(quoted){
      if(char==='"'){
        if(text[i+1]==='"'){value+='"';i++;}
        else{quoted=false;quoteClosed=true;}
      }else{
        value+=char;
        if(char==='\n'||(char==='\r'&&text[i+1]!=='\n'))line++;
      }
      continue;
    }
    if(char===','){cell();continue;}
    if(char==='\r'||char==='\n'){
      if(char==='\r'&&text[i+1]==='\n')i++;
      endRow();line++;continue;
    }
    if(quoteClosed)fail('INVALID_CSV_QUOTING','CSV:'+line);
    if(char==='"'){
      if(value!=='')fail('INVALID_CSV_QUOTING','CSV:'+line);
      quoted=true;explicit=true;continue;
    }
    value+=char;
  }
  if(quoted)fail('INVALID_CSV_QUOTING','CSV:'+line);
  if(row.length||value!==''||explicit)endRow();
  return rows;
}
const dangerous = value => /^[\t\r\n\u0000-\u0020\uFEFF]*[=+\-@＝＋－＠]|^[\t\r\n]/u.test(value);
function csvValue(value) {
  if (value===undefined) return '';
  let text=value===null?'~null':String(value);
  // Quoting alone does not prevent spreadsheet formula interpretation.
  if(typeof value==='string'&&(dangerous(text)||text.startsWith("'")||text==='~null'))text="'"+text;
  return '"'+text.replaceAll('"','""')+'"';
}
function csvFile(rows){return '\uFEFF'+rows.map(row=>row.map(csvValue).join(',')).join('\r\n')+'\r\n';}
function csvDecode(value){
  if(typeof value!=='string')return value;
  if(value==='~null')return null;
  if(value.startsWith("'")&&(value.slice(1).startsWith("'")||dangerous(value.slice(1))||value.slice(1)==='~null'))return value.slice(1);
  return value;
}
function readTable(rows, allowed, required, sheet, csv=false) {
  if (!rows.length) fail('EMPTY_FILE',sheet);
  const header=rows[0].cells.map(v=>String(v??'').trim());
  const nonempty=header.filter(Boolean);
  if(required.some(key=>!header.includes(key)) || nonempty.some(key=>!allowed.includes(key))
    || new Set(nonempty).size!==nonempty.length)fail('INVALID_HEADERS',sheet+':'+rows[0].line);
  const entries=[];
  for(const row of rows.slice(1)){
    if(!row.cells.some(value=>value!==undefined&&value!==''))continue;
    if(row.cells.some((v,i)=>v!==undefined&&v!==''&&!header[i]))fail('UNMAPPED_COLUMN',sheet+':'+row.line);
    const entry={};
    header.forEach((key,i)=>{if(key&&row.cells[i]!==undefined)entry[key]=csv?csvDecode(row.cells[i]):row.cells[i];});
    entries.push({entry,location:sheet+':'+row.line});
  }
  return entries;
}
function numeric(value,field,location) {
  if(value===null)return null;
  if(!/^[0-9]{1,5}$/.test(String(value)))fail('INVALID_NUMBER',location+'.'+field);
  return Number(value);
}
function flag(value,field,location) {
  if(value===true||value==='true'||value==='TRUE')return true;
  if(value===false||value==='false'||value==='FALSE')return false;
  fail('INVALID_BOOLEAN',location+'.'+field);
}
function mappedRows(rows,sheets,csv) {
  const banks=new Map(),errors=[];
  function getBank(e,loc) {
    const base=bankId(e.course,e.lesson,loc);
    const key=bankKey(base);
    if(!banks.has(key))banks.set(key,{...base,questions:[],locations:[]});
    return banks.get(key);
  }
  for(const {entry,location} of rows){
    if(entry.kind==='report')fail('REPORT_NOT_IMPORTABLE',location);
    try{
      if(entry.version!==undefined && numeric(entry.version,'version',location)!==VERSION)fail('UNSUPPORTED_FORMAT_VERSION',location);
      const bank=getBank(entry,location);
      const row={question:{}};
      for(const key of ['id','tempId'])if(entry[key])row[key]=String(entry[key]);
      for(const key of ['example','active'])if(entry[key]!==undefined)row[key]=flag(entry[key],key,location);
      for(const key of columns){
        const value=entry[key];
        if(value===undefined)continue;
        if(jsonFields.has(key)){
          const parsed=value===null||value==='~null'?null:inspectJson(String(value));
          if(key==='audioRef')row.audioRef=parsed;
          else row.question[key]=parsed;
        }else if(key==='slot')row.question.slot=numeric(value,key,location);
        else if(key==='answer'){
          if(value===null||value==='~null')row.question.answerIndex=null;
          else if(/^[A-H]$/i.test(String(value)))row.question.answerIndex=String(value).toUpperCase().charCodeAt(0)-65;
          else fail('INVALID_ANSWER',location+'.answer');
        }else if(key==='shuffleOptions')row.question[key]=flag(value,key,location);
        else if(questionKeys.includes(key))row.question[key]=key==='difficulty'&&typeof value==='number'?value:value===null||value==='~null'?null:String(value);
      }
      bank.questions.push(row);bank.locations.push(location);
    }catch(error){errors.push({location:error.location||location,id:entry.id,code:error.code||error.message});}
  }
  if(!csv){
    for(const [sheet,kind] of [['SimilarityRules','similarityRules'],['AnswerExposureRules','answerExposureRules'],['BankSettings','settings']]){
      if(!sheets[sheet]?.length)continue;
      const values=readTable(sheets[sheet],['course','lesson','data','kind'],['course','lesson','data'],sheet);
      for(const {entry,location} of values){
        try{
          if(entry.kind==='report')fail('REPORT_NOT_IMPORTABLE',location);
          const bank=getBank(entry,location);
          const data=inspectJson(String(entry.data ?? ''));
          if(Object.hasOwn(bank,kind))fail('DUPLICATE_SECTION',location);
          bank[kind]=data;
        }catch(error){errors.push({location:error.location||location,code:error.code||error.message,blocking:true});}
      }
    }
  }
  if(!banks.size && !errors.length)fail('EMPTY_FILE');
  return {banks:[...banks.values()],errors};
}

const crcTable=Array.from({length:256},(_,i)=>{
  for(let n=0;n<8;n++)i=(i>>>1)^((i&1)?0xedb88320:0);
  return i>>>0;
});
function crc(bytes){let n=0xffffffff;for(const b of bytes)n=(n>>>8)^crcTable[(n^b)&255];return (n^0xffffffff)>>>0;}
function view(bytes){return new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);}
function zipStore(files) {
  const body=[], directory=[];
  let offset=0, dirSize=0;
  for(const [name,value] of Object.entries(files)){
    const filename=encoder.encode(name), bytes=encoder.encode(value), checksum=crc(bytes);
    const local=new Uint8Array(30+filename.length), l=view(local);
    l.setUint32(0,0x04034b50,true);l.setUint16(4,20,true);l.setUint16(6,2048,true);
    l.setUint32(14,checksum,true);l.setUint32(18,bytes.length,true);l.setUint32(22,bytes.length,true);
    l.setUint16(26,filename.length,true);local.set(filename,30);
    const dir=new Uint8Array(46+filename.length), d=view(dir);
    d.setUint32(0,0x02014b50,true);d.setUint16(4,20,true);d.setUint16(6,20,true);d.setUint16(8,2048,true);
    d.setUint32(16,checksum,true);d.setUint32(20,bytes.length,true);d.setUint32(24,bytes.length,true);
    d.setUint16(28,filename.length,true);d.setUint32(42,offset,true);dir.set(filename,46);
    body.push(local,bytes);directory.push(dir);offset+=local.length+bytes.length;dirSize+=dir.length;
  }
  const end=new Uint8Array(22), d=view(end);
  d.setUint32(0,0x06054b50,true);d.setUint16(8,directory.length,true);d.setUint16(10,directory.length,true);
  d.setUint32(12,dirSize,true);d.setUint32(16,offset,true);
  const result=new Uint8Array(offset+dirSize+22);
  let position=0;for(const bytes of [...body,...directory,end]){result.set(bytes,position);position+=bytes.length;}
  return result;
}
async function zipRead(bytes) {
  if(bytes.length<22||view(bytes).getUint32(0,true)!==0x04034b50)fail('INVALID_XLSX_SIGNATURE');
  const d=view(bytes),files=new Map();
  let eocd=-1;
  for(let p=bytes.length-22;p>=Math.max(0,bytes.length-65557);p--){
    if(d.getUint32(p,true)===0x06054b50&&p+22+d.getUint16(p+20,true)===bytes.length){eocd=p;break;}
  }
  if(eocd<0 || d.getUint16(eocd+4,true)||d.getUint16(eocd+6,true))fail('INVALID_XLSX_ZIP');
  const n=d.getUint16(eocd+10,true),start=d.getUint32(eocd+16,true), size=d.getUint32(eocd+12,true);
  if(n<1||n>128||d.getUint16(eocd+8,true)!==n||start+size!==eocd)fail('INVALID_XLSX_DIRECTORY');
  let p=start,total=0;
  for(let i=0;i<n;i++){
    if(p+46>eocd||d.getUint32(p,true)!==0x02014b50)fail('INVALID_XLSX_DIRECTORY');
    const flags=d.getUint16(p+8,true),method=d.getUint16(p+10,true),checksum=d.getUint32(p+16,true);
    const compact=d.getUint32(p+20,true),raw=d.getUint32(p+24,true);
    const length=d.getUint16(p+28,true), extra=d.getUint16(p+30,true),comment=d.getUint16(p+32,true),offset=d.getUint32(p+42,true);
    if(p+46+length+extra+comment>eocd || offset+30>start || flags&1 || ![0,8].includes(method))fail('INVALID_XLSX_ENTRY');
    const name=decoder.decode(bytes.subarray(p+46,p+46+length));
    if(!/^[\w.[\]/ -]+$/.test(name)||name.startsWith('/')||name.split('/').includes('..')||files.has(name))fail('INVALID_XLSX_ENTRY');
    if(/externalLinks|vbaProject|\.bin$|connections\.xml/i.test(name))fail('UNSAFE_XLSX_LINK');
    total+=raw;
    if(total>MAX_XML || raw>MAX_XML)fail('XLSX_EXPANSION_LIMIT');
    const s=offset+30+d.getUint16(offset+26,true)+d.getUint16(offset+28,true);
    if(d.getUint32(offset,true)!==0x04034b50||d.getUint16(offset+8,true)!==method||s+compact>start
      ||decoder.decode(bytes.subarray(offset+30,offset+30+d.getUint16(offset+26,true)))!==name)fail('INVALID_XLSX_ENTRY');
    files.set(name,{method,raw,checksum,compressed:bytes.subarray(s,s+compact)});
    p+=46+length+extra+comment;
  }
  if(p!==eocd)fail('INVALID_XLSX_DIRECTORY');
  const decoded=new Map();
  for(const [name,item] of files){
    if(!/\.(xml|rels)$/.test(name))continue;
    let data=item.compressed;
    if(item.method===8){
      const reader=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
      const chunks=[];let produced=0;
      for(;;){
        const next=await reader.read();if(next.done)break;
        produced+=next.value.length;
        if(produced>item.raw||produced>MAX_XML){await reader.cancel();fail('XLSX_EXPANSION_LIMIT');}
        chunks.push(next.value);
      }
      data=new Uint8Array(produced);let offset=0;
      for(const chunk of chunks){data.set(chunk,offset);offset+=chunk.length;}
    }
    if(data.length!==item.raw||crc(data)!==item.checksum)fail('INVALID_XLSX_CHECKSUM');
    const text=decoder.decode(data);
    if(/<!DOCTYPE|<!ENTITY/i.test(text))fail('UNSAFE_XLSX_XML');
    const doc=new DOMParser().parseFromString(text,'application/xml');
    if(doc.getElementsByTagName('parsererror').length)fail('INVALID_XLSX_XML');
    for(const rel of doc.getElementsByTagNameNS('*','Relationship')){
      if(rel.getAttribute('TargetMode')?.toLowerCase()==='external')fail('UNSAFE_XLSX_LINK');
    }
    if(doc.getElementsByTagNameNS('*','f').length)fail('UNSAFE_XLSX_FORMULA');
    decoded.set(name,doc);
  }
  return decoded;
}
async function readXlsx(bytes) {
  const files=await zipRead(bytes), wb=files.get('xl/workbook.xml'),rels=files.get('xl/_rels/workbook.xml.rels');
  if(!wb||!rels||!files.has('[Content_Types].xml'))fail('INVALID_XLSX_WORKBOOK');
  const find=(root,tag)=>[...(root?.getElementsByTagNameNS('*',tag)||[])];
  const parts=new Map(find(rels,'Relationship').map(e=>[e.getAttribute('Id'),e.getAttribute('Target')]));
  const strings=find(files.get('xl/sharedStrings.xml'),'si').map(node=>find(node,'t').map(n=>n.textContent).join(''));
  const sheets={};let count=0;
  for(const sheet of find(wb,'sheet')){
    const name=sheet.getAttribute('name');
    if(!sheetNames.includes(name))continue;
    if(Object.hasOwn(sheets,name))fail('DUPLICATE_SHEET',name);
    const id=sheet.getAttribute('r:id')||[...sheet.attributes].find(a=>a.localName==='id')?.value;
    const target=parts.get(id);
    if(!target)fail('INVALID_XLSX_WORKBOOK',name);
    const url=new URL(target,'https://local.invalid/xl/workbook.xml');
    const location=url.pathname.slice(1);
    if(url.origin!=='https://local.invalid'||!/^xl\/worksheets\/[\w.-]+\.xml$/.test(location)||!files.has(location))
      fail('INVALID_XLSX_SHEET',name);
    const table=[];
    for(const row of find(files.get(location),'row')){
      if(++count>MAX_ROWS+90)fail('ROW_LIMIT',name);
      const line=Number(row.getAttribute('r'))||table.length+1;
      const cells=[];
      for(const cell of find(row,'c')){
        const ref=cell.getAttribute('r')?.match(/^([A-Z]{1,3})([1-9][0-9]*)$/);
        if(!ref)fail('INVALID_XLSX_CELL',name+':'+line);
        const col=[...ref[1]].reduce((sum,c)=>sum*26+c.charCodeAt(0)-64,0)-1;
        if(col>=80)fail('COLUMN_LIMIT',name+':'+line);
        const type=cell.getAttribute('t'), v=find(cell,'v')[0]?.textContent;
        let value;
        if(type==='inlineStr')value=find(cell,'t').map(t=>t.textContent).join('');
        else if(type==='s'){
          if(!/^[0-9]+$/.test(v||'')||strings[Number(v)]===undefined)fail('INVALID_XLSX_CELL',name+':'+line);
          value=strings[Number(v)];
        }else if(type==='b')value=v==='1'?true:v==='0'?false:undefined;
        else if(type==='e')fail('INVALID_XLSX_CELL',name+':'+line);
        else if((type===null||type==='n')&&v!==undefined)value=Number(v);
        else value=v;
        if(value!==undefined)cells[col]=value;
      }
      if(cells.some(value=>value!==undefined&&value!==''))table.push({cells,line});
    }
    sheets[name]=table;
  }
  if(sheets.README?.some(row=>row.cells.includes('REPORT_ONLY')))fail('REPORT_NOT_IMPORTABLE');
  if(!sheets.Questions)fail('MISSING_QUESTIONS_SHEET');
  return mappedRows(readTable(sheets.Questions,columns,['course','lesson','type','slot'],'Questions'),sheets,false);
}

const xml=(value)=>String(value).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replaceAll('&','&amp;')
  .replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll('\r','&#13;');
function colName(i) {
  let s='';for(i++;i>0;i=Math.floor((i-1)/26))s=String.fromCharCode(65+(i-1)%26)+s;
  return s;
}
const mainNS='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const docNS='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const pkgNS='http://schemas.openxmlformats.org/package/2006/relationships';
function sheetXml(rows){
  const grid=rows.map((row,i)=>'<row r="'+(i+1)+'">'+row.map((value,j)=>{
    if(value===undefined)return '';
    const ref=colName(j)+(i+1), style=i===0?' s="1"':'';
    if(typeof value==='number')return '<c r="'+ref+'"'+style+'><v>'+value+'</v></c>';
    return '<c r="'+ref+'"'+style+' t="inlineStr"><is><t xml:space="preserve">'+xml(value===null?'~null':value)+'</t></is></c>';
  }).join('')+'</row>').join('');
  return '<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="'+mainNS+'"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="32" width="20" customWidth="1"/></cols><sheetData>'+grid+'</sheetData></worksheet>';
}
function workbook(sheets){
  const names=Object.keys(sheets),parts={};
  parts['[Content_Types].xml']='<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+names.map((_,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('')+'</Types>';
  parts['_rels/.rels']='<Relationships xmlns="'+pkgNS+'"><Relationship Id="rId1" Type="'+docNS+'/officeDocument" Target="xl/workbook.xml"/></Relationships>';
  parts['xl/workbook.xml']='<workbook xmlns="'+mainNS+'" xmlns:r="'+docNS+'"><sheets>'+names.map((name,i)=>'<sheet name="'+xml(name)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>';
  parts['xl/_rels/workbook.xml.rels']='<Relationships xmlns="'+pkgNS+'">'+names.map((_,i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+docNS+'/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('')+'<Relationship Id="rStyles" Type="'+docNS+'/styles" Target="styles.xml"/></Relationships>';
  parts['xl/styles.xml']='<styleSheet xmlns="'+mainNS+'"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF285140"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf fontId="0" fillId="0" borderId="0" xfId="0"/><xf fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
  names.forEach((name,i)=>{parts['xl/worksheets/sheet'+(i+1)+'.xml']=sheetXml(sheets[name]);});
  return zipStore(parts);
}
function questionTable(banks,kind='exchange'){
  return [columns,...banks.flatMap(bank=>bank.questions.map(row=>columns.map(key=>{
    if(key==='version')return VERSION;
    if(key==='kind')return kind;
    if(key==='course'||key==='lesson')return bank[key];
    if(key==='answer')return Number.isInteger(row.question.answerIndex)?String.fromCharCode(65+row.question.answerIndex):row.question.answerIndex;
    const val=key==='audioRef'||['id','tempId','example','active'].includes(key)?row[key]:row.question[key];
    return jsonFields.has(key)&&val!=null?JSON.stringify(val):val;
  })))];
}
const guide=[
  ['어휘랜드 문제은행 / Vocabulary Land','파일 규격 v1'],
  ['등록 / Import','Questions 탭의 example=true는 건너뜁니다. 작성 후 false로 변경하세요.'],
  ['정답 / Answer','A–H, server index = letter − A. 듣기 O/X는 A=O, B=X.'],
  ['보기 / Options','JSON 배열. options는 공통, optionsKo와 optionsEn은 동일 길이.'],
  ['녹음 / Audio','audioRef는 등록된 {course,lesson,id}. 파일 또는 URL을 넣지 않습니다.'],
  ['규칙 / Rules','data 셀에 기존 규칙 배열 JSON. 참조되는 새 문항의 tempId는 tmp-로 시작.'],
  ['검증 / Validation','정상 행을 선택해 검증한 뒤 공유 초안에 등록합니다.'],
];
function makeDocument(banks,kind='exchange'){
  return {format:'minssem-question-bank',version:VERSION,kind,banks};
}
function build(format,doc) {
  if(format==='json')return JSON.stringify(doc,null,2)+'\n';
  if(format==='csv')return csvFile(questionTable(doc.banks,doc.kind));
  if(format!=='xlsx')fail('UNSUPPORTED_FORMAT');
  const section=key=>[['course','lesson','data','kind'],...doc.banks.filter(bank=>Object.hasOwn(bank,key))
    .map(bank=>[bank.course,bank.lesson,JSON.stringify(bank[key]),doc.kind])];
  const readme=doc.kind==='report'?[...guide,['REPORT_ONLY','조회 전용 / Not importable']]:guide;
  const sheets={README:readme,Questions:questionTable(doc.banks,doc.kind),SimilarityRules:section('similarityRules'),
    AnswerExposureRules:section('answerExposureRules'),BankSettings:section('settings')};
  const versions=doc.banks.filter(bank=>Object.hasOwn(bank,'history')||Object.hasOwn(bank,'publishedVersion'));
  if(versions.length)sheets.History=[['course','lesson','publishedVersion','draftRevision','event'],
    ...versions.flatMap(bank=>(bank.history?.length?bank.history:[null]).map(event=>[
      bank.course,bank.lesson,bank.publishedVersion,bank.draftRevision,event===null?'':JSON.stringify(event)]))];
  return workbook(sheets);
}
async function parse(file){
  if(!file?.size)fail('EMPTY_FILE');
  if(file.size>MAX_FILE)fail('FILE_LIMIT');
  const kind=file.name.toLowerCase().split('.').at(-1);
  if(!['json','csv','xlsx'].includes(kind))fail('UNSUPPORTED_FORMAT');
  const bytes=new Uint8Array(await file.arrayBuffer());
  if(kind==='xlsx')return {...await readXlsx(bytes),format:kind};
  let text;
  try{text=decoder.decode(bytes);}catch{fail('INVALID_UTF8');}
  if(text.includes('\u0000'))fail('INVALID_UTF8');
  if(kind==='json')return {...collectDocument(inspectJson(text)),format:kind};
  if(/^\s*[\[<{]/.test(text))fail('INVALID_CSV_SIGNATURE');
  return {...mappedRows(readTable(csvRows(text),columns,['course','lesson','type','slot'],'CSV',true),{},true),format:kind};
}
const api=Object.freeze({parse,build,makeDocument,columns,questionKeys,questionTable,guide,csvFile,MAX_FILE});
if(typeof module==='object'&&module.exports)module.exports=api;
else root.MinssemBankFormats=api;
})(typeof window==='object'?window:globalThis);
