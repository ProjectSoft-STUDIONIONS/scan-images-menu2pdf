const { spawn } = require('child_process');
const path = require('path');
const root = path.join(__dirname);   // modules/dialogs
const dialogs = (fileJsonMenu, versionApp = '2.9.3') => {
	return new Promise((resolve, reject) => {
		let cmd, args;

		if (process.platform === 'win32') {
			cmd = path.normalize(path.join(root, 'windows', 'dialogs.exe'));
			args = ['--typemenu', fileJsonMenu,
					'/version', versionApp];
			// Тест
			// cmd = 'python';
			// args = [path.join(root, 'linux', 'dialogs.py'),
			// 		'--typemenu', fileJsonMenu,
			// 		'--version', versionApp];
		} else {
			// Linux: запускаем интерпретатор с текстом скрипта
			cmd = 'python3';
			args = [path.join(root, 'linux', 'dialogs.py'),
					'--typemenu', fileJsonMenu,
					'--version', versionApp];
		}

		const child = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] });
		let out = '', err = '';
		child.stdout.on('data', d => out += d);
		child.stderr.on('data', d => err += d);

		child.on('error', e => reject(e));   // python3 не найден и т. п.
		child.on('close', code => {
			const s = out.trim();
			if (code !== 0) return reject(err.trim() || `exit ${code}`);
			if (!s) return reject('None');
			resolve(s);   // отдаём сырую строку
		});
	});
};

module.exports = dialogs;
