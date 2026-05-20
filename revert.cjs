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
  '#280905': '#111111',
  '#740a03': '#1a1a1a',
  '#c3110c': '#2a2a2a',
  '#e6501b': '#ef4444',
};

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

  // Restore the things that were explicitly replaced in `update-colors.js`
  replaceClass('text-[#c3110c]', 'text-red-600');
  replaceClass('border-[#c3110c]', 'border-[#2a2a2a]'); 
  replaceClass('bg-[#c3110c]', 'bg-[#222222]');
  replaceClass('hover:text-[#e6501b]', 'hover:text-red-500');
  replaceClass('hover:text-[#c3110c]', 'hover:text-red-600');
  replaceClass('hover:bg-[#e6501b]', 'hover:bg-red-600');
  replaceClass('hover:bg-[#c3110c]', 'hover:bg-[#333333]');
  replaceClass('hover:border-[#e6501b]', 'hover:border-red-500');
  replaceClass('hover:border-[#c3110c]', 'hover:border-gray-500');
  replaceClass('ring-[#e6501b]', 'ring-red-500');
  replaceClass('ring-[#c3110c]', 'ring-red-600');
  replaceClass('focus:border-[#c3110c]', 'focus:border-[#555]');
  
  // Specific contextual replacements based on grep results
  replaceClass('border-[#c3110c] border-t-transparent', 'border-red-600 border-t-transparent');
  replaceClass('from-[#c3110c]', 'from-red-600');
  replaceClass('bg-red-700/20 text-[#c3110c]', 'bg-red-700/20 text-red-500');
  replaceClass('border-[#c3110c]/50', 'border-red-600/50');
  replaceClass('border-[#c3110c]/30', 'border-red-600/30');
  replaceClass('bg-[#c3110c]/90', 'bg-red-600/90');
  replaceClass('bg-[#c3110c]/20 text-[#c3110c]', 'bg-red-600/20 text-red-500');
  replaceClass('bg-[#c3110c]/20 hover:bg-[#c3110c]/40', 'bg-red-600/20 hover:bg-red-600/40');
  replaceClass('bg-[#c3110c]/10 text-[#c3110c]', 'bg-red-600/10 text-red-500');
  replaceClass('hover:bg-[#c3110c]/10 text-gray-500', 'hover:bg-red-600/10 text-gray-500');
  replaceClass('shadow-red-600/20', 'shadow-red-600/20');
  
  // Custom button styling and fixes
  replaceClass('bg-red-700 hover:bg-[#2a2a2a]', 'bg-red-700 hover:bg-red-600');
  replaceClass('bg-red-700 hover:bg-[#333333]', 'bg-red-700 hover:bg-red-600');
  replaceClass('bg-[#222222] hover:bg-red-600', 'bg-red-600 hover:bg-red-500');
  replaceClass('bg-[#222222] hover:bg-blue-600', 'bg-[#1a1a1a] hover:bg-blue-600');

  Object.keys(map).forEach(key => {
    if (content.includes(key)) {
      content = content.replaceAll(key, map[key]);
      changed = true;
    }
  });

  if (changed) {
    fs.writeFileSync(file, content, 'utf8');
  }
});
