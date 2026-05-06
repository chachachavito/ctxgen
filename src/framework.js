// --- FRAMEWORK DETECTION
export function detectFrameworks(files, fileContents) {
  const isInternal = (f) => /src\/(language|framework|interpreter|diagnostics|signals|ipo|systemType|scoring|aggregator|multi|scanner|config|utils)/i.test(f);
  const safeFiles = files.filter(f => !isInternal(f));
  const safeContents = fileContents.filter((_, i) => !isInternal(files[i]));

  const confidence = {};
  const sampleContents = safeContents.slice(0, 50);

  const hasFile = (name) => safeFiles.some(f => f.endsWith(name));
  const hasPath = (pattern) => safeFiles.some(f => pattern.test(f));
  const hasContent = (regex) => sampleContents.some(c => regex.test(c));

  const add = (name, score = 1) => {
    confidence[name] = (confidence[name] || 0) + score;
  };

  const getFileContent = (name) => {
    const idx = safeFiles.findIndex(f => f.endsWith(name));
    return idx !== -1 ? safeContents[idx] : null;
  };

  const composerJson = getFileContent('composer.json');
  if (composerJson) {
    try {
      const parsed = JSON.parse(composerJson);
      const reqs = { ...(parsed.require || {}), ...(parsed['require-dev'] || {}) };
      if (reqs['laravel/framework']) add('laravel', 3);
      if (reqs['symfony/console']) add('symfony', 3);
      if (reqs['slim/slim']) add('slim', 3);
      if (reqs['codeigniter4/framework']) add('codeigniter', 3);
      if (reqs['roots/sage']) add('wordpress', 3);
    } catch(e) {}
  }

  const packageJson = getFileContent('package.json');
  if (packageJson) {
    try {
      const parsed = JSON.parse(packageJson);
      const deps = { ...(parsed.dependencies || {}), ...(parsed.devDependencies || {}) };
      if (deps['gulp']) add('gulp', 3);
      if (deps['webpack']) add('webpack', 3);
      if (deps['vite']) add('vite', 3);
      if (deps['grunt']) add('grunt', 3);
      if (deps['@angular/core']) add('angular', 3);
      if (deps['next']) add('nextjs', 3);
      if (deps['nuxt']) add('nuxt', 3);
      
      if (deps['react']) add('react', 2);
      if (deps['vue']) add('vue', 2);
      if (deps['express']) add('express', 2);
      if (deps['fastify']) add('fastify', 2);
    } catch(e) {}
  }

  const gemfile = getFileContent('Gemfile');
  if (gemfile && gemfile.includes('gem "rails"') || gemfile?.includes("gem 'rails'")) {
    add('rails', 3);
  }

  const reqTxt = getFileContent('requirements.txt');
  if (reqTxt) {
    if (/^django==/im.test(reqTxt)) add('django', 3);
    if (/^flask==/im.test(reqTxt)) add('flask', 3);
    if (/^fastapi==/im.test(reqTxt)) add('fastapi', 3);
  }

  // --- JS / TS
  if (hasFile('next.config.js')) add('nextjs', 2);
  if (hasPath(/\/app\//) && hasFile('next.config.js')) add('nextjs', 1);
  if (hasFile('vite.config.js')) add('vite', 2);
  if (hasContent(/from ['"](react|react-dom)['"]/i) && hasFile('package.json')) add('react', 2);
  if (hasContent(/from ['"](vue)['"]/) && hasFile('package.json')) add('vue', 2);
  if (hasContent(/@angular\//i) && hasFile('package.json')) add('angular', 2);

  // --- BACKEND JS
  if (hasContent(/express\(/) && hasFile('package.json')) add('express', 2);
  if (hasContent(/fastify\(/) && hasFile('package.json')) add('fastify', 2);
  if (hasContent(/@nestjs\//i) && hasFile('package.json')) add('nestjs', 2);

  // --- PHP
  if (hasFile('composer.json') && hasPath(/app\/Http\/Controllers/)) add('laravel', 2);
  if (hasPath(/wp-content/) && hasFile('wp-config.php')) add('wordpress', 2);

  // --- PYTHON
  if (hasContent(/^from django/m) && hasFile('manage.py')) add('django', 2);
  if (hasContent(/from fastapi/i) && hasFile('pyproject.toml')) add('fastapi', 2);
  if (hasContent(/from flask/i) && hasFile('requirements.txt')) add('flask', 2);

  // --- RUBY
  if (hasPath(/app\/controllers/) && hasFile('Gemfile')) add('rails', 2);

  // --- JAVA
  if (hasContent(/org\.springframework/i) && (hasFile('pom.xml') || hasFile('build.gradle'))) add('spring', 2);

  return Object.entries(confidence)
    .filter(([_, score]) => score >= 2)
    .map(([name]) => name);
}
