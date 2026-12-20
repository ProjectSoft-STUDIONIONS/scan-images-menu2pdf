process.on('unhandledRejection', (reason, promise) => {
	console.log("");
	console.log("unhandledRejection");
	console.log(reason);
	console.log(promise);
	console.log("");
});
function DeleteException(value) {
	this.value = value;
	this.message = "Невшзможно удалить";
	this.toString = function () {
		return this.value + this.message;
	};
}

var date        = 0,
	jsonPars    = null,
	json        = null,
	startTime   = 0, 
	endTime     = 0,
	jsonType    = [],
	dir         = '',
	typeMenu    = false,
	mapsFiles   = [],
	produser    = '',
	author      = '',
	timeRun     = "0.00s";

require('events').EventEmitter.defaultMaxListeners = 15;

const ttl = process.title,
	argv = (() => {
		const args = {};
		process.argv.slice(2).map( (element) => {
			const matches = element.match( '(?:[-]{1,2})([a-zA-Z0-9-]+)(?:=(.*))?');
			if ( matches ){
				args[matches[1]] = matches[2]
					.replace(/^['"]/, '').replace(/['"]$/, '');
			}
		});
		return args;
	})(),
	fs = require('fs'),
	{ join, extname, } = require('path'),
	cliProgress = require('cli-progress'),
	{ spawn, exec } = require('child_process'),
	{ PDFDocument } =  require('pdf-lib'),
	sharp = require('sharp'),
	dialogs =  require('./modules/dialogs/dialogs.js'),
	halfWindow = Math.max(10, Math.floor((process.stdout.columns || 100) / 2)),
	utils = require('./modules/utils'),
	{
		alignToCenter,
		cursor,
		centerText,
		clearLine,
		clearScreen,
		decorationText,
		stripAnsi,
		truncatePath,
		visibleLength,
	} = require('./modules/utils'),
	config = require('./package.json'),
	fileMenu = 'menu.json',
	/**
	 * Размер страниц
	 */
	wPortrait = 1240,
	wLandscape = 1754,
	rotate = -90,
	scale = .5,
	// Символы прогрессбара
	barCompleteChar   = '■', //'█', // Индикатор завершения
	barIncompleteChar = '—', //'▒', // Индикатор незавершенности
	// 1.2.3
	version_app = config.version.slice(0, 5);
// console.log(process.stdout.columns);
let barPdf = null,
	sizeW  = wPortrait,
	sizeH  = wLandscape,
	locale = (Intl.DateTimeFormat().resolvedOptions().locale.match(/^(\w+)/) || ['ru'])[0],
	/**
	 * Дефолтный язык
	 * 
	 * После сохранения дефолтного языка в файл, перевод в файле language.ваша_локаль.json можно изменить.
	 * В данном блоке ничего нельзя менять. Это ДЕФОЛТ.
	 */
	langOld = {
		"author": "Комбинат питания",
		"closing_the_program": "Закрытие программы",
		"completed_by_user": "Завершено пользователем",
		"deleting_img_files": "Удаляем директорию с обработанными изображениями",
		"deleting_pdf_files": "Удаляем содержимое директории с PDF файлами",
		"directory_is_empty": "Директория пустая",
		"error": "Ошибка",
		"error_close": "Для продолжения нажмите любую клавишу...",
		"error_generating_pdf": "Ошибка при генерации PDF",
		"error_read": "Ошибка чтения",
		"error_reading_json": "Ошибка при чтении JSON",
		"error_search": "Ошибка поиска",
		"file_menu_error": "Файл `%s` поврежден или не существует",
		"generating_pdf_files": "Генерация PDF файлов",
		"image_optimization": "Оптимизация изображений",
		"images_not_found": "Для обработки изображения не найдены",
		"information": "ИНФОРМАЦИЯ",
		"processing": "ПРОЦЕСС",
		"produser": "Школа",
		"selected_date": "Выбранная Дата",
		"selected_directory": "Выбранная директория",
		"selected_menu_type": "Выбранный тип меню",
		"start": "ЗАПУСК",
		"time_spent_in_seconds": "Затраченное время в секундах",
		"workdays": "Кол-во учебных дней"
	},
	langLoad = fs.existsSync(`./language.${Intl.DateTimeFormat().resolvedOptions().locale}.json`) ? require(`./language.${Intl.DateTimeFormat().resolvedOptions().locale}.json`) : langOld,
	indexStr = '',
	indexArr = [];

config.description = config.description.trim();
config.soundEnable = (String(config.soundEnable).toLowerCase() === 'true') || false;
process.title = ((process.title != config.description) ? config.description : process.title) + ` v${version_app}`;

// pad - Формирование имени файла изображения длиною в 4 символа
// По умолчанию = 4
// Делаем 10 и не трогаем
const pad = 10,
	// Кто запустил приложение
	// Параметр обязателен только при запуске programm.exe
	// Не задаётся
	runing = argv["runing"] ? !!argv["runing"].toLowerCase() : false,
	// Длина прогресс бара в символах
	barWidth = Math.max(10, Math.floor((process.stdout.columns || 145) / 2)) - 3,
	lang = Object.fromEntries(Object.entries(Object.assign(langOld, langLoad)).sort()),
	// Опции для создания прогресс бара
	optionsBar = {
		autopadding:         true, // Символы заполнения к отформатированному времени и процентам, чтобы обеспечить фиксированную ширину
		autopaddingChar:     '0000000000', // Последовательность символов, используемая для автозаполнения
		format:              (decorationText(`  {bar} `, 'brightCyan') + decorationText(`{percentage}% | {value}/{total} | {timeRun} | {eta}s`, 'brightGreen')), // Шаблон прогресс бара
		barCompleteChar:     barCompleteChar,
		barIncompleteChar:   barIncompleteChar,
		barsize:             barWidth,  
		hideCursor:          true, // Скрыть курсор
		emptyOnZero:         true, // Отображать прогресс бара с итоговым значением, равным нулю (0), как пустые, а не полные
		forceRedraw:         true, // Запускать перерисовку в каждом кадре, даже если прогресс остается прежним
	},
	optionsBarClose = {
		autopadding:         true, // Символы заполнения к отформатированному времени и процентам, чтобы обеспечить фиксированную ширину
		autopaddingChar:     '0000000000', // Последовательность символов, используемая для автозаполнения
		format:              (decorationText(`  {bar}  `, 'brightRed') + decorationText(`{percentage}% | {eta}s/{total}s`, 'brightGreen')), // Шаблон прогресс бара
		barCompleteChar:     barCompleteChar,
		barIncompleteChar:   barIncompleteChar,
		barsize:             barWidth,
		hideCursor:          true, // Скрыть курсор
		emptyOnZero:         true, // Отображать прогресс бара с итоговым значением, равным нулю (0), как пустые, а не полные
		forceRedraw:         true, // Запускать перерисовку в каждом кадре, даже если прогресс остается прежним
	},
	// Основная пауза закрытия 20 сек.
	pauseDelay = 20000,
	// На сколько сократить основную паузу при удачном завершении.
	// Не более значения pauseDelay.
	pauseAwait = 15000, // 20 сек. - 15 сек. = 5 сек.
	// На сколько сократить основную паузу при ошибке.
	// Не более значения pauseDelay.
	pauseError = 17000, // 20 сек. - 17 сек. = 3 сек.
	// Для получения кол-ва учебных дней.
	// Не превышаем более 1 недели
	// Дефолт - 5 дней
	getWorkDays = (value) => {
		const n = typeof value === 'boolean' ? NaN : Number(value);
		return Number.isInteger(n) && n >= 1 && n <= 7 ? n : 5;
	},
	// Сепаратор в пути директории
	separator = function() {
		/**
		 * Сепаратор по умалчанию
		 */
		let sep;
		switch (require(`os`).platform().toLowerCase().replace(/[0-9]/g, ``).replace(`darwin`, `macos`)) {
			case `win`:
				/**
				 * Сепаратор в Windows
				 */
				sep = "\\";
				break;
			default:
				sep = "/";
				break;
		}
		return sep;
	},
	sp = separator(),
	sleep = (ms) => {
		return new Promise(resolve => setTimeout(resolve, ms));
	},
	closeDelay = function(ms, rtn = true) {
		if (rtn) {
			let value = 0,
				mms = Math.ceil(ms / 1000);
			barPdf = new cliProgress.Bar(optionsBarClose, cliProgress.Presets.shades_classic);
			barPdf.start(mms, value);
			let inCal = setInterval(function(){
				value += 0.1;
				barPdf.update(value);
				if(value > mms){
					barPdf.terminal.cursor(true);
					barPdf.stop();
					clearInterval(inCal);
				}
			}, 100);
			return new Promise(resolve => setTimeout(resolve, ms));
		}
		return new Promise(resolve => setTimeout(resolve, ms));
	},
	isDir = function(dir_read){
		return new Promise(function(resolve, reject){
			try {
				let stats = fs.lstatSync(dir_read);
				if (stats.isDirectory()) {
					resolve(true);
				}else{
					resolve(false);
				}
			}catch (e) {
				resolve(false);
			}
		});
	},
	emptyDir = function(dirPath) {
		let dirContents = fs.readdirSync(dirPath);
		for (let fileOrDirPath of dirContents) {
			try {
				let fullPath = join(dirPath, fileOrDirPath);
				let stat = fs.statSync(fullPath);
				if (stat.isDirectory()) {
					if (fs.readdirSync(fullPath).length) {
						emptyDir(fullPath);
					}
					fs.rmdirSync(fullPath);
				} else {
					fs.unlinkSync(fullPath);
				}
			} catch (e) {
				// Если не удалось что-то удалить
				// По сути должен быть выход
				const errDir = join(dirPath, fileOrDirPath);
				closeDelay(pauseDelay - pauseError).then(() => {
					console.log(errDir);
				}).catch(() => {
					console.log(errDir);
				});
				throw errDir;
			}
		}
	},
	readDirectory = function(dir_read){
		return new Promise(function(resolve, reject) {
			let files = fs.readdirSync(dir_read).filter(function(fn) {
					if(fn.endsWith('.jpg') || fn.endsWith('.jpeg') || fn.endsWith('.png') || fn.endsWith('.JPG') || fn.endsWith('.JPEG') || fn.endsWith('.PNG')){
						return true;
					}
					return false;
				});
			resolve(files);
		})
	},
	resize = async (input, output) => {
		try {
			const typeImage = sizeW > sizeH ? 'landscape' : 'portrait';
			const A4 = { w: 210, h: 297 };
			const targetIsPortrait = (typeImage === 'portrait');

			// Нормализация: EXIF запечён в пиксели, тег Orientation удалён
			const buffer = await sharp(input).rotate().toBuffer();
			const meta = await sharp(buffer).metadata();

			const needRotate = (meta.width > meta.height) === targetIsPortrait;

			// Реальные размеры ПОСЛЕ доворота (при повороте на 90/270 они меняются местами)
			const iw = needRotate ? meta.height : meta.width;
			const ih = needRotate ? meta.width : meta.height;

			const pageW = targetIsPortrait ? 1240 : 1754;
			const pageH = targetIsPortrait
				? Math.round(pageW / A4.w * A4.h)
				: Math.round(pageW / A4.h * A4.w);

			const scale = Math.min(pageW / iw, pageH / ih);

			let pipeline = sharp(buffer);
			if (needRotate) {
				pipeline = pipeline.rotate(rotate);
			}

			const outBuffer = await pipeline
				.resize({ width: Math.round(iw * scale), withoutEnlargement: true })
				.jpeg({ quality: 80, mozjpeg: true })
				.toBuffer();

			fs.writeFileSync(output, outBuffer);
		} catch (e) {
			if ( barPdf ) {
				barPdf.terminal.cursor(true);
				barPdf.stop();
			}
			console.log(e);
			throw e;
		}
	},
	pdfGenerator = (outDir, imgs) => {
		return new Promise(async (resolve, reject) => {
			// Определяем кол-во учебных дней
			let workDays = getWorkDays(jsonPars[typeMenu].workdays);
			// Формат даты для имени файла
			const format = "%y.%m.%d";
			// Если директория для PDF не существует - создать
			let pdfDirs = await isDir(outDir);
			let startsTime = (new Date()).getTime();
			if(!pdfDirs){
				fs.mkdirSync(outDir);
			}
			try {
				var files = await readDirectory(imgs);
				if(files.length){
					let tmpArray = jsonPars[typeMenu]["items"];
					let day;
					mapsFiles = [];
					indexArr.forEach((a, b, c) => {
						mapsFiles.push(tmpArray[parseInt(a)]);
					});
					let i = 0;
					// Кол-во файлов в файле PDF
					// Зависит от типа меню
					let c = jsonPars[typeMenu]["files"];
					let k = 0;
					// Количество пунктов меню
					let f = mapsFiles.length;
					let pdfDoc;
					// Прогресс PDF
					console.log(alignToCenter([
						{
							key:   decorationText(`${lang.generating_pdf_files}... `, 'brightYellow'),
							value: ``
						}
					]));
					let progressPDfIndex = 0;
					let progressPdfTotal = parseInt(files.length / jsonPars[typeMenu]["files"]);
					barPdf = new cliProgress.Bar(optionsBar, cliProgress.Presets.shades_classic);
					barPdf.start(progressPdfTotal, progressPDfIndex);
					barPdf.update(progressPDfIndex, {
						timeRun: "0.00s",
						eta: "0.00"
					});
					// Бежим по файлам
					for(let file of files){
						// Формируем маску имени файла и директории файла
						// Формат: dd-mm-yyyy
						let d = date.getDate(),
							m = String(date.getMonth() + 1).padStart(2, "0"),
							y = String(date.getFullYear()),
							dd = String(d).padStart(2, "0"),
							// Имя файла (Дата)
							frm = format.replace("%d", dd).replace("%m", m).replace("%y", y),
							// Формируем дату для title
							intlDate = new Intl.DateTimeFormat("ru", {dateStyle: "short"}).format(date.getTime());
						// Формируем путь и имя файла
						// Имя директории
						let mask = `${y}.${m}.${dd}`,
							pdfFile = `${frm}-${mapsFiles[k].sufix}.pdf`,
							// Если директория не существует и multidir включен - создаём директорию
							pdfDir = await isDir(join(outDir, mask)),
							fImage = join(imgs, file),
							// Читаем изображение в буффер
							image = fs.readFileSync(fImage),
							ext = extname(file);
						ext = ext.toLowerCase();
						// Если счётчик страниц на старте i == 0
						// Создаём PDF документ 
						// Сделать сохранение в соответствии с индексами
						if(i == 0){
							if(!pdfDir && jsonPars[typeMenu]["multidir"]){
								fs.mkdirSync(join(outDir, mask));
							}
							pdfDoc = await PDFDocument.create();
						}
						// Загружаем изображение в PDF файл
						let pdfImage;
						if(ext == '.jpg' || ext == '.jpeg'){
							pdfImage = await pdfDoc.embedJpg(image);
						}else if(ext == '.png'){
							pdfImage = await pdfDoc.embedPng(image);
						}
						if(pdfImage){
							// Размеры страницы по ориентации меню (в пикселях * scale):
							// Каждодневное (portrait)  -> 1240 x 1754
							// Десятидневное (landscape)-> 1754 x 1240
							const pageW = sizeW * scale;
							const pageH = sizeH * scale;
							// Добавляем страницу нужной ориентации
							let page = pdfDoc.addPage([pageW, pageH]);
							// Реальные размеры изображения в pdf-lib
							const imgW = pdfImage.width;
							const imgH = pdfImage.height;
							// Вписываем изображение в страницу без искажений:
							// один коэффициент на обе стороны, ничего не выходит за края
							const fit = Math.min(pageW / imgW, pageH / imgH);
							const drawW = imgW * fit;
							const drawH = imgH * fit;
							// Рисуем изображение чётко по центру страницы
							page.drawImage(pdfImage, {
								x: (pageW - drawW) / 2,
								y: (pageH - drawH) / 2,
								width: drawW,
								height: drawH,
							});
						}
						// Увеличиваем счётчик страниц
						++i;
						// Если счётчик страниц в PDF равен установленному количеству
						if(i == c){
							// Автор
							// Создатель
							// Продюсер
							// Автор документа - откуда получили документ.
							// Проще говоря, кто организовывает питание в школе
							pdfDoc.setAuthor(author);
							// Кто создаёт документ
							// Проще говоря - это школа и т. п.
							pdfDoc.setProducer(produser);
							// Приложение, которое создаёт документ.
							// Данную строчку по лицензии MIT удалять нельзя ни в коем случае!!!
							// Производителем файла должна быть программа, которая является официальной версией!
							// Мы сюда так же добавляем имена библиотек jimp, pdf-lib и мою программу
							pdfDoc.setCreator("node, jimp, pdf-lib, scanMenu2pdf");
							// Заполнение метатегов документа
							// Это обязательное действие.
							// Заголовок
							// Ключевые слова
							// Тема (Описание)
							pdfDoc.setTitle(mapsFiles[k].title + " на " + intlDate);
							pdfDoc.setKeywords([mapsFiles[k].title + " на " + intlDate]);
							pdfDoc.setSubject(mapsFiles[k].title + " на " + intlDate);
							// Время создания файла
							// Время модификации файла
							pdfDoc.setCreationDate(new Date());
							pdfDoc.setModificationDate(new Date());
							// Включаем отображение title при просмотре в программе просмотра (Adobe PDF Reader, Foxit PDF Reader, etc...)
							pdfDoc.catalog.getOrCreateViewerPreferences().setDisplayDocTitle(true);
							// Сохраняем
							let pdfBytes = await pdfDoc.save();
							// Прогресс PDF
							++progressPDfIndex;
							let eta = parseFloat(((new Date()).getTime() - startsTime) / 1000).toFixed(2) + 's';
							barPdf.update(progressPDfIndex, {
								timeRun: eta
							});
							// Пишем в файл
							// Если multidir включен, то mask не меняет значение и директория создана
							// Иначе оно пустое и файлы сохраняются в pdf директорию
							mask = !jsonPars[typeMenu]["multidir"] ? `` : `${mask}${sp}`;
							fs.writeFileSync(join(outDir, mask, pdfFile), pdfBytes);
							// Увеличиваем счётчик типов меню
							++k;
							// Если счётчик равен кол-ву типов меню
							// Увеличиваем дату
							// Счётчик обнуляем
							if(k == f){
								day = date.getDay();
								// Если пятница - увеличиваем на 3 дня
								// или увеличиваем на один (следующий день).
								// 4 дня  - увеличиваем на 4
								// 5 дней - увеличиваем на 3
								// 6 дней - увеличиваем на 2
								// 7 дней - увеличиваем на 1
								if(day == workDays){
									day = 8 - workDays;
								}else{
									day = 1;
								}
								k = 0;
								date.setDate(d + day);
							}
							i = 0;
							// Пауза для красоты?
							await sleep(100);
						}
					}
					barPdf.terminal.cursor(true);
					barPdf.stop();
					resolve();
				}else{
					reject(decorationText(String(`  ${lang.directory_is_empty}: ${imgs}`), 'red'));
				}
			}catch(e){
				reject(e);
			}
		});
	},
	start = () => {
		return new Promise((resolve, reject) => {
			cursor(false);
			try{
				try {
					// Читаем JSON меню
					json = fs.readFileSync(fileMenu);
				}catch(ee){
					// Ошибка чтения
					let arr = lang.file_menu_error.split('|');
					arr[0] = decorationText(arr[0], 'brightYellow');
					arr[1] = decorationText(fileMenu, 'red');
					arr[2] = decorationText(arr[2], 'brightYellow');
					cursor(true);
					reject(`\n\n  ${arr.join("")}\n\n`);
					// Выходим
					return;
				}
				jsonPars = JSON.parse(json);
			}catch(e) {
				// Ошибка парсинга
				cursor(true);
				console.log("\n\n");
				reject(decorationText(`  ${lang.error_reading_json}!\n\n`, 'red'));
				return;
			}
			console.log("");
			console.log(centerText(decorationText(config.description, 'brightGreen') + decorationText(' v' + version_app, 'brightYellow')));
			console.log("");
			// Вывод ЗАПУСК...
			console.log(centerText(decorationText(`${lang.start}...`, 'brightYellow')));
			console.log("");
			dialogs(fileMenu, version_app).then((data) => {
				// Запуск
				startTime = new Date().getTime();
				// Проверить полученные данные
				try {
					data = JSON.parse(data);
				} catch(err_json){
					// Ошибка парсинга JSON
					cursor(true);
					throw decorationText(`  ${lang.error_reading_json}!`, 'red');
					// Выходим
					return;
				}
				if(parseInt(data.typemenu) > -1 && data.directory != "None" && data.data.length) {
					typeMenu = parseInt(data.typemenu);
					produser = data.produser;
					author = data.author;
					dir = data.directory;
					// Вот здесь на всякий случай
					let tm = jsonPars[typeMenu].workdays || 5;
					jsonPars[typeMenu].workdays = tm;
					// Самый лучший вариант даты представленной как число.
					// Преобразуем строку "1703289600", например, в число,
					// обязательно умножив на 1000 (миллисекунды), 
					// и применяем его в конструкторе даты
					date = new Date(parseInt(data.data) * 1000);
					let day = date.getDay();
					// Перепроверить!!!
					// С количеством учебных дней
					// От 1 до 7 т. е. неделя полностью
					// 0 - воскресенье и он по-любому выходной
					if(day > tm){
						day = 7 - tm;
					}else if(day == 0){
						day = 1;
					} else {
						day = 0;
					}
					// Очищение консоли
					// Очистка строки
					clearLine();
					// Подняться на одну строку
					process.stdout.moveCursor(0, -1);
					// Очистка строки
					clearLine();
					// Подняться на одну строку
					process.stdout.moveCursor(0, -1);
					// Очистка строки
					clearLine();
					// Информация
					console.log(
						// Выравнивание строки по центру
						centerText(decorationText(`${lang.information}`, 'brightYellow'))
					);
					console.log("");
					console.log(
						// Выравнивание объекта строки по центру
						alignToCenter(
							// Массив обектов (строк) {key: '', value: ''}
							// key   -> Левая сторона
							// value -> Правая сторона
							[
								// Школа
								{
									key:   decorationText(`${lang.produser}:`, 'brightYellow'),
									value: decorationText(truncatePath(produser, halfWindow - 1), 'brightCyan')
								},
								// Комбинат
								{
									key:   decorationText(`${lang.author}:`, 'brightYellow'),
									value: decorationText(truncatePath(author, halfWindow - 1), 'brightCyan')
								},
								// Количество рабочих дней
								{
									key:   decorationText(`${lang.workdays}:`, 'brightYellow'),
									value: decorationText(truncatePath(getWorkDays(jsonPars[typeMenu].workdays) + "", halfWindow - 1), 'brightCyan')
								},
								// Меню
								{
									key:   decorationText(`${lang.selected_menu_type}:`, 'brightYellow'),
									value: decorationText(truncatePath(jsonPars[typeMenu]["name"], halfWindow - 1), 'brightCyan')
								},
								// Дата
								{
									key:   decorationText(`${lang.selected_date}:`, 'brightYellow'),
									value: decorationText(truncatePath(date.toLocaleDateString(), halfWindow - 1), 'brightCyan')
								},
								// Директория
								{
									key:   decorationText(`${lang.selected_directory}:`, 'brightYellow'),
									value: decorationText(truncatePath(dir, 35), 'brightCyan')
								}
							]
						)
					);
					console.log("");
					const resize_dir = join(dir, `opimization`),
						pdf_dir = join(dir, `pdf`);
					date.setDate(date.getDate() + day);
					indexStr = data.index;
					indexArr = indexStr.split(',');
					//let is_dir = await isDir(dir);
					isDir(dir).then(bool => {
						if(bool) {
							// Каждодневное  меню width = 1134
							// Десятидневное меню width = 1604
							readDirectory(dir).then((images) => {
								// Проверить длину массива
								if(images.length) {
									isDir(pdf_dir).then(async bool => {
										// Если директория есть - очищаем
										bool && emptyDir(pdf_dir);
										// Удаляем директорию ресайзов
										try {fs.rmSync(resize_dir, { recursive: true, force: true }) }catch(e){}
										// Создаём директорию ресайзов
										try { fs.mkdirSync(resize_dir) }catch(e){}
										// Ресайз изображений
										// portrait     - книжная
										// landscape    - альбомная
										// по умолчанию - книжная    (1130 x 1600)
										//
										// Если надо добавить, то добавляем новые условия.
										// Размер страниц PDF строится только от размера полученных изображений.
										// Для изображений мы задаём только ширину страницы. Высота изменяется пропорционально.
										// Но теперь в функции resize удалив параметр -thumbnaul и 
										// раскомментировав аргументы для -thumbnail и последующие
										// мы можем ресайзить под конкретные размеры.
										// Может где-то пригодится...
										switch(jsonPars[typeMenu]["size"]){
											case 'portrait':
												sizeW = wPortrait;
												sizeH = wLandscape;
												break;
											case 'landscape':
												sizeW = wLandscape;
												sizeH = wPortrait;
												break;
											default:
												sizeW = wPortrait;
												sizeH = wLandscape;
												break;
										}
										console.log(alignToCenter([
											{
												key:   decorationText(`${lang.image_optimization}... `, 'brightYellow'),
												value: ``
											}
										]));
										// Прогресс по изображениям
										let startsTime = (new Date()).getTime(),
											progressImgIndex = 0,
											progressImgTotal = images.length;
										barPdf = new cliProgress.Bar(optionsBar, cliProgress.Presets.shades_classic);
										barPdf.start(progressImgTotal, progressImgIndex);
										barPdf.update(progressImgIndex, {
											timeRun: "0.00s",
											eta: "0.00"
										});
										// Старт ресайза
										for(let image of images){
											++progressImgIndex;
											let inputFile = join(dir, image),
												ext = extname(image).toLowerCase(),
												outF = ("0".repeat(pad) + progressImgIndex).slice(-pad) + ext,
												outputFile = join(resize_dir, outF);
											await resize(inputFile, outputFile);
											// Прогресс Изображений
											let eta = parseFloat(((new Date()).getTime() - startsTime) / 1000).toFixed(2) + 's';
											barPdf.update(progressImgIndex, {
												timeRun: eta
											});
										}
										barPdf.terminal.cursor(true);
										barPdf.stop();
										// Очистить две строки
										clearLine();
										process.stdout.moveCursor(0, -1);
										clearLine();
										process.stdout.moveCursor(0, -1);
										// Генерация PDF файлов
										pdfGenerator(pdf_dir, resize_dir).then((str) => {
											endTime = new Date().getTime();
											let time = endTime - startTime;
											time = parseFloat(time / 1000).toFixed(2);
											closePrg(resize_dir);
											// Очистить четыре строки
											clearLine();
											process.stdout.moveCursor(0, -1);
											clearLine();
											process.stdout.moveCursor(0, -1);
											clearLine();
											process.stdout.moveCursor(0, -1);
											clearLine();
											process.stdout.moveCursor(0, -1);
											// Пустая строка
											console.log("\n");
											// Затраченное время
											console.log(
												alignToCenter([
													{
														key: decorationText(lang.time_spent_in_seconds + ":", 'brightYellow'),
														value: decorationText(time + "s", 'brightGreen'),
													}
												])
											);
											// Пустая строка
											console.log("");
											// Закрытие программы
											resolve(alignToCenter([
												{
													key: decorationText(lang.closing_the_program + "... ", 'brightYellow'),
													value: ``,
												}
											]));
										}).catch(function(err){
											closePrg(resize_dir);
											cursor(true);
											console.log("\n\n");
											reject(decorationText(`  ${lang.error_generating_pdf}!`, 'red'));
											return;
										});
									}).catch(e => {
										// isDir не возвращает reject
										cursor(true);
										reject(decorationText(`  ${lang.error} pdf_dir`, 'red'));
									});
								} else {
									cursor(true);
									reject(decorationText(`  ${lang.images_not_found}.`, 'red'));
								}
							}).catch(e => {
								// Ошибка чтения директории
								cursor(true);
								reject(decorationText(`  ${lang.error_read} dir`, 'red'));
							});
						} else {
							// Директория обработки не найдена
							// Но пока оставим
							cursor(true);
							reject(decorationText(`  ${lang.error_search} dir`, 'red'));
						}
					}).catch(e => {
						// isDir не возвращает reject
						// Закрытие программы
						// Но пока оставим
						cursor(true);
						reject(decorationText(`  ${lang.error_search} dir`, 'red'));
					});
				} else {
					closePrg();
					// Завершено пользователем
					resolve(
						alignToCenter([
							{
								key: decorationText(lang.completed_by_user + " ", 'brightYellow'),
								value: ' ',
							}
						]) + "\n" +
						// Закрытие программы
						alignToCenter([
							{
								key: decorationText(lang.closing_the_program + "... ", 'brightYellow'),
								value: ``,
							}
						])
					);
				}
			}).catch((error) => {
				barPdf && (
					barPdf.terminal.cursor(true),
					barPdf.stop()
				);
				cursor(true);
				closePrg();
				reject(`  ${decorationText(lang.error, 'red')}\n\n  ${error}`);
			});
		});
	},
	closePrg = async (imgdir = false) =>{
		if(typeof imgdir == 'string'){
			if(await isDir(imgdir)){
				fs.rmSync(imgdir, { recursive: true, force: true });
			}
		}
	},
	fnClose = (clear) => {
		cursor(true);
		clear && clearScreen();
		process.stdin.setRawMode(false);
		process.stdin.resume();
		//process.stdin.pause();
		clear && process.exit();
	},
	escapeUnicode = (str) => str.replace(/[\u0080-\uFFFF]/g, ch => '\\u' + ch.charCodeAt(0).toString(16).padStart(4, '0'));

// Перезапишем файл языка
// Для своей локали пользователь сделает сам.
fs.writeFileSync(
	`language.${locale}.json`,
	escapeUnicode(JSON.stringify(lang, null, "\t")) + "\n",
	{
		encoding: "utf8"
	}
);

process.stdin.resume();
process.stdin.setRawMode(true);
process.stdin.setEncoding('utf8');
// Старт
start().then(data => {
	console.log(data);
	cursor(true);
	// Закрытие консоли
	closeDelay(pauseDelay - pauseError)
		.then((d) => fnClose(true))
		.catch((e) => fnClose(false));
}).catch(error => {
	cursor(true);
	// Выводим ошибку
	// Окно не закрываем
	console.log(error);
	// Закрытие консоли
	closeDelay(pauseDelay - pauseError)
		.then((d) => fnClose(true))
		.catch((e) => fnClose(false));
});
