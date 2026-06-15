// Sistema de Códigos de Vinculação de Empresas
// Armazenamento local em ./HMB-TRANSPORTEVANDO/empresas.json

const EMPRESAS_DB_PATH = './HMB-TRANSPORTEVANDO/empresas.json';

// Gera código único no formato HMB-XXXXXX
function generateEmpresaCode() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = 'HMB-';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

// Carrega empresas do arquivo JSON
async function loadEmpresas() {
  try {
    const response = await fetch(EMPRESAS_DB_PATH);
    if (!response.ok) {
      // Se arquivo não existe, retorna estrutura vazia
      return { empresas: [], ultimaAtualizacao: null };
    }
    const data = await response.json();
    return data;
  } catch (error) {
    console.error('Erro ao carregar empresas:', error);
    return { empresas: [], ultimaAtualizacao: null };
  }
}

// Salva empresas no arquivo JSON
async function saveEmpresas(data) {
  try {
    data.ultimaAtualizacao = new Date().toISOString();
    // Em ambiente web, não podemos escrever diretamente no sistema de arquivos
    // Usamos localStorage como fallback
    localStorage.setItem('hmb-empresas', JSON.stringify(data));
    console.log('Empresas salvas no localStorage (fallback para ambiente web)');
    return true;
  } catch (error) {
    console.error('Erro ao salvar empresas:', error);
    return false;
  }
}

// Verifica se código já existe
async function codeExists(code) {
  const data = await loadEmpresas();
  return data.empresas.some(emp => emp.codigo === code);
}

// Cria nova empresa com código único
async function createEmpresa(nomeEmpresa) {
  let code;
  let attempts = 0;
  const maxAttempts = 100;
  
  // Gera código único
  do {
    code = generateEmpresaCode();
    attempts++;
    if (attempts >= maxAttempts) {
      throw new Error('Não foi possível gerar código único após múltiplas tentativas');
    }
  } while (await codeExists(code));
  
  const empresa = {
    codigo: code,
    nome: nomeEmpresa.toUpperCase(),
    ativo: true,
    dataCriacao: new Date().toISOString(),
    dataAtivacao: new Date().toISOString()
  };
  
  const data = await loadEmpresas();
  data.empresas.push(empresa);
  await saveEmpresas(data);
  
  return empresa;
}

// Valida código de empresa
async function validateEmpresaCode(code) {
  if (!code) return { valid: false, message: 'Código não fornecido' };
  
  const data = await loadEmpresas();
  const empresa = data.empresas.find(emp => emp.codigo === code.toUpperCase());
  
  if (!empresa) {
    return { valid: false, message: 'Código não encontrado' };
  }
  
  if (!empresa.ativo) {
    return { valid: false, message: 'Empresa desativada' };
  }
  
  return { valid: true, empresa };
}

// Ativa/desativa empresa
async function toggleEmpresaStatus(code, ativo) {
  const data = await loadEmpresas();
  const empresa = data.empresas.find(emp => emp.codigo === code.toUpperCase());
  
  if (!empresa) {
    return { success: false, message: 'Empresa não encontrada' };
  }
  
  empresa.ativo = ativo;
  empresa.dataAtivacao = ativo ? new Date().toISOString() : null;
  await saveEmpresas(data);
  
  return { success: true, empresa };
}

// Lista todas as empresas
async function listEmpresas() {
  const data = await loadEmpresas();
  return data.empresas;
}

// Busca empresa por código
async function getEmpresaByCode(code) {
  const data = await loadEmpresas();
  return data.empresas.find(emp => emp.codigo === code.toUpperCase());
}

// Exporta funções para uso global
window.$empresaCodes = {
  generateEmpresaCode,
  loadEmpresas,
  saveEmpresas,
  codeExists,
  createEmpresa,
  validateEmpresaCode,
  toggleEmpresaStatus,
  listEmpresas,
  getEmpresaByCode
};

console.log('✅ Sistema de códigos de empresas carregado');
