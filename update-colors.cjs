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

const map = {
  '#0a0a0a': '#280905',
  '#0d0f11': '#280905',
  '#111111': '#280905',
  '#111': '#280905',
  
  '#161616': '#740a03',
  '#16181d': '#740a03',
  '#1a1a1a': '#740a03',
  '#1f2128': '#740a03',
  '#1f1616': '#740a03',
  
  '#222222': '#c3110c',
  '#222': '#c3110c',
  '#2a2a2a': '#c3110c',
  '#2a2d36': '#c3110c',
  '#333': '#c3110c',
  
  '#dc2626': '#c3110c', // red-600 in hex
  '#ef4444': '#e6501b', // red-500 in hex
  '#9b2226': '#c3110c',
  '#801b1f': '#740a03',
};

const files = walkSync('./src');
files.forEach(file => {
  let content = fs.readFileSync(file, 'utf8');
  let changed = false;
  
  Object.keys(map).forEach(key => {
    if (content.includes(key)) {
      content = content.replaceAll(key, map[key]);
      changed = true;
    }
  });

  const replaceClass = (search, replace) => {
    if (content.includes(search)) {
      content = content.replaceAll(search, replace);
      changed = true;
    }
  }

  replaceClass('text-orange-600', 'text-[#c3110c]'); // cleanup if run multiple times
  replaceClass('text-red-500', 'text-[#c3110c]');
  replaceClass('text-red-600', 'text-[#c3110c]');
  replaceClass('border-red-500', 'border-[#c3110c]');
  replaceClass('border-red-600', 'border-[#c3110c]');
  replaceClass('bg-red-500', 'bg-[#c3110c]');
  replaceClass('bg-red-600', 'bg-[#c3110c]');
  replaceClass('hover:text-red-500', 'hover:text-[#e6501b]');
  replaceClass('hover:text-red-600', 'hover:text-[#e6501b]');
  replaceClass('hover:bg-red-500', 'hover:bg-[#e6501b]');
  replaceClass('hover:bg-red-600', 'hover:bg-[#e6501b]');
  replaceClass('hover:bg-red-700', 'hover:bg-[#e6501b]');
  replaceClass('hover:border-red-500', 'hover:border-[#e6501b]');
  replaceClass('hover:border-red-600', 'hover:border-[#e6501b]');
  replaceClass('ring-red-500', 'ring-[#e6501b]');
  replaceClass('ring-red-600', 'ring-[#e6501b]');
  replaceClass('focus:border-red-500', 'focus:border-[#c3110c]');
  replaceClass('focus:border-red-600', 'focus:border-[#c3110c]');

  if (changed) {
    fs.writeFileSync(file, content, 'utf8');
  }
});
console.log('Colors updated');
