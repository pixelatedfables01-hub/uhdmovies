const fs = require('fs');
const path = require('path');

const walkSync = (dir, filelist = []) => {
  fs.readdirSync(dir).forEach(file => {
    const dirFile = path.join(dir, file);
    if (fs.statSync(dirFile).isDirectory()) {
      filelist = walkSync(dirFile, filelist);
    } else if (dirFile.endsWith('.tsx') || dirFile.endsWith('.ts') || dirFile.endsWith('.css')) {
      filelist.push(dirFile);
    }
  });
  return filelist;
};

const map = {};

const files = walkSync('./src');
files.forEach(file => {
  let content = fs.readFileSync(file, 'utf8');
  let changed = false;

  const replaceClass = (search, replace) => {
    if (content.includes(search)) {
      content = content.replaceAll(search, replace);
      changed = true;
    }
  }

  replaceClass('bg-red-700 hover:bg-[#222222]', 'bg-red-700 hover:bg-red-600');
  replaceClass('bg-red-700 hover:bg-[#333333]', 'bg-red-700 hover:bg-red-600');
  replaceClass('hover:bg-[#222222] hover-bg-red-600', 'hover:bg-red-600'); 
  replaceClass('bg-[#1a1a1a] hover:bg-[#222222]', 'bg-[#1a1a1a] hover:bg-[#2a2a2a]');
  
  if (changed) {
    fs.writeFileSync(file, content, 'utf8');
  }
});
