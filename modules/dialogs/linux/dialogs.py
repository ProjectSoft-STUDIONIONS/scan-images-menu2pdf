#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Конвертирование отсканированных изображений меню в PDF файлы v2.9.7
# Диалог выбора параметров (Python/Tkinter, Linux-ветка; для тестов работает и на Windows)

import sys, os, json, time, calendar, argparse, configparser
import tkinter as tk
from tkinter import ttk, filedialog
from datetime import date

APP_VERSION = '2.9.7'

DAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
MONTHS = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль',
		  'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь']

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# Тексты по умолчанию — они же пишутся в locale.ini при первом запуске
DEFAULT_LOCALE = {
	'CaptionStr':       'Конвертирование отсканированных изображений меню в PDF файлы v{v}',
	'GroupBox1Str':     'Календарь',
	'ProduserStr':      'Школа:',
	'AuthorStr':        'Комбинат:',
	'Label3Str':        'Тип меню:',
	'GroupMenuStr':     'Меню для генерации',
	'StrSelectDir':     'Выбрать директорию...',
	'StartButtonStr':   'Запуск',
	'CancelBtnCaption': 'Отмена',
	'DateStr':          'Выбранная дата: ',
	'DirStr':           'Директория: ',
	'ErrDirStr':        'Укажите директорию со сканами!',
	'ErrMenuStr':       'Выберите хотя бы один тип меню!',
}


# ---------------------------------------------------------------- helpers

def out_json(obj):
	# ensure_ascii=True: русские символы уходят как \uXXXX, наружу — чистый ASCII,
	# так же, как TJSONObject.ToJSON в exe. JSON.parse в Node разворачивает сам.
	print(json.dumps(obj, ensure_ascii=True, separators=(',', ':')))
	sys.stdout.flush()


def fail(msg):
	print('Ошибка: ' + str(msg), file=sys.stderr)
	sys.exit(1)


def beep():
	try:
		if sys.platform == 'win32':
			import winsound
			winsound.MessageBeep()
		else:
			sys.stdout.write('\a')
			sys.stdout.flush()
	except Exception:
		pass


def load_locale():
	parser = configparser.ConfigParser()
	ini = os.path.join(BASE_DIR, 'locale.ini')
	if not parser.read(ini, encoding='utf-8-sig'):
		parser['Lang'] = DEFAULT_LOCALE
		with open(ini, 'w', encoding='utf-8-sig') as f:
			parser.write(f)
	loc = dict(parser['Lang']) if parser.has_section('Lang') else {}
	for k, v in DEFAULT_LOCALE.items():          # добираем недостающие ключи
		loc.setdefault(k, v)
	return loc


class Settings:
	"""Чтение/запись settings.ini: секции [Directory], [Produser], [Author]."""

	def __init__(self, path):
		self.path = path
		self.parser = configparser.ConfigParser()
		if not self.parser.read(self.path, encoding='utf-8-sig'):
			self.parser['Directory'] = {'SelectDir': ''}
			self.parser['Produser'] = {'ProduserName': ''}
			self.parser['Author'] = {'AuthorName': ''}
			self.save()

	def get(self, section, key, default=''):
		return self.parser.get(section, key, fallback=default)

	def set(self, section, key, value):
		if not self.parser.has_section(section):
			self.parser.add_section(section)
		self.parser[section][key] = str(value)

	def save(self):
		with open(self.path, 'w', encoding='utf-8-sig') as f:
			self.parser.write(f)


class ToolTip:
	def __init__(self, widget, text_fn):
		self.widget, self.text_fn, self.tip = widget, text_fn, None
		widget.bind('<Enter>', self.show)
		widget.bind('<Leave>', self.hide)

	def show(self, _e=None):
		if self.tip:
			return
		x = self.widget.winfo_rootx() + 12
		y = self.widget.winfo_rooty() + self.widget.winfo_height() + 4
		self.tip = tk.Toplevel(self.widget)
		self.tip.wm_overrideredirect(True)
		self.tip.wm_geometry(f'+{x}+{y}')
		tk.Label(self.tip, text=self.text_fn(), bg='#ffffe0', relief='solid',
				 borderwidth=1, font=('sans', 8), justify='left',
				 wraplength=300).pack()

	def hide(self, _e=None):
		if self.tip:
			self.tip.destroy()
			self.tip = None


# ---------------------------------------------------------------- dialog

class Dialog(tk.Tk):
	def __init__(self, config, version):
		super().__init__()
		self.config_data = config if isinstance(config, list) else []
		if not self.config_data:
			fail('Файл типов меню пуст или имеет неверный формат')
		self.version = version
		self.loc = load_locale()
		self.today = date.today()
		self.year, self.month, self.day = self.today.year, self.today.month, self.today.day
		self._sel = None
		self.result = None
		self.index_str = ''
		self.checks, self.cb_widgets = [], []

		self.settings = Settings(os.path.join(BASE_DIR, 'settings.ini'))
		s = self.settings

		self.title(self.loc['CaptionStr'].replace('{v}', version))
		self.resizable(False, False)
		pad = {'padx': 8, 'pady': 2}

		# --- Шапка: Школа, Комбинат, Месяц, Год ---
		head = tk.Frame(self)
		head.pack(fill='x', **pad)
		tk.Label(head, text=self.loc['ProduserStr']).grid(row=0, column=0, sticky='w')
		self.produser_edit = tk.Entry(head, width=40)
		self.produser_edit.grid(row=0, column=1, sticky='we', padx=6)
		self.produser_edit.insert(0, s.get('Produser', 'ProduserName'))
		ToolTip(self.produser_edit, lambda: 'Название школы')

		tk.Label(head, text=self.loc['AuthorStr']).grid(row=1, column=0, sticky='w')
		self.author_edit = tk.Entry(head, width=40)
		self.author_edit.grid(row=1, column=1, sticky='we', padx=6)
		self.author_edit.insert(0, s.get('Author', 'AuthorName'))
		ToolTip(self.author_edit, lambda: 'Название комбината питания')

		tk.Label(head, text='Месяц:').grid(row=0, column=2, sticky='w', padx=(16, 2))
		self.month_box = ttk.Combobox(head, values=MONTHS, state='readonly', width=10)
		self.month_box.grid(row=0, column=3, sticky='w')
		self.month_box.bind('<<ComboboxSelected>>', self.on_calendar_change)

		tk.Label(head, text='Год:').grid(row=1, column=2, sticky='w', padx=(16, 2))
		self.year_box = ttk.Combobox(head, state='readonly', width=6,
									 values=[str(y) for y in range(2020, 2041)])
		self.year_box.grid(row=1, column=3, sticky='w')
		self.year_box.bind('<<ComboboxSelected>>', self.on_calendar_change)

		# --- Календарь ---
		cal = tk.LabelFrame(self, text=self.loc['GroupBox1Str'])
		cal.pack(fill='x', **pad)
		self.cal_grid = tk.Frame(cal)
		self.cal_grid.pack(padx=6, pady=4)
		self.cells, self.cell_bg = {}, {}

		# --- Строка выбранной даты ---
		self.date_label = tk.Label(self, fg='red', anchor='w')
		self.date_label.pack(fill='x', **pad)

		# --- Тип меню ---
		tk.Label(self, text=self.loc['Label3Str'], anchor='w').pack(fill='x', **pad)
		self.type_box = ttk.Combobox(self, state='readonly', width=40)
		self.type_box.pack(fill='x', **pad)
		self.type_box.bind('<<ComboboxSelected>>', self.on_type_change)

		self.menu_label = tk.Label(self, fg='red', anchor='w')
		self.menu_label.pack(fill='x', padx=8, pady=0)

		# --- Чекбоксы «Меню для генерации» ---
		group = tk.LabelFrame(self, text=self.loc['GroupMenuStr'])
		group.pack(fill='x', padx=8, pady=0)
		self.inner = tk.Frame(group)
		self.inner.pack(fill='x')

		# --- Директория ---
		self.dir_label = tk.Label(self, fg='red', anchor='w')
		self.dir_label.pack(fill='x', padx=8, pady=0)

		# --- Кнопки ---
		bar = tk.Frame(self)
		bar.pack(fill='x', **pad)
		self.btn_dir = tk.Button(bar, text=self.loc['StrSelectDir'],
								 command=self.on_pick_dir)
		self.btn_dir.pack(side='left')
		self.btn_start = tk.Button(bar, text=self.loc['StartButtonStr'],
								   bg='#dfe9ff', command=self.on_start)
		self.btn_start.pack(side='right', padx=(0, 4))
		self.btn_cancel = tk.Button(bar, text=self.loc['CancelBtnCaption'],
									fg='red', command=self.on_cancel)
		self.btn_cancel.pack(side='right')

		# --- Инициализация ---
		self.directory = s.get('Directory', 'SelectDir')
		self.fill_yearbox()
		self.fill_monthbox()
		self.draw_calendar()
		self.fill_types()
		self.update_date()
		if self.directory and os.path.isdir(self.directory):
			self.dir_label.config(text=self.loc['DirStr'] + self.directory)

		self.setup_tab_order()
		self.bind('<Escape>', lambda e: self.on_cancel())
		base = getattr(sys, '_MEIPASS', os.path.dirname(os.path.abspath(__file__)))
		icon_path = os.path.join(base, 'favicon.png')
		if os.path.isfile(icon_path):
			try:
				self.icon_photo = tk.PhotoImage(file=icon_path)
				# Если 16×16 мелковато — чуть увеличим для панели задач
				self.iconphoto(True, self.icon_photo.zoom(4))
			except tk.TclError:
				pass  # файл битый или не PNG — не страшно, диалог всё равно откроется
		self.protocol('WM_DELETE_WINDOW', self.on_cancel)

	# ------------------------------------------------------------ календарь

	def fill_yearbox(self):
		self.year_box.set(str(self.year))

	def fill_monthbox(self):
		self.month_box.set(MONTHS[self.month - 1])

	def on_calendar_change(self, _e=None):
		self.month = self.month_box.current() + 1
		self.year = int(self.year_box.get())
		self.draw_calendar(focus=True)

	def draw_calendar(self, focus=False):
		for w in self.cal_grid.winfo_children():
			w.destroy()
		for i, d in enumerate(DAYS):
			tk.Label(self.cal_grid, text=d, width=5, relief='groove', takefocus=0,
					 font=('sans', 9, 'bold')).grid(row=0, column=i)
		offset = date(self.year, self.month, 1).weekday()
		total = calendar.monthrange(self.year, self.month)[1]
		self.cells, self.cell_bg = {}, {}
		col, row = offset, 1
		for d in range(1, total + 1):
			cell = tk.Label(self.cal_grid, text=str(d), width=5,
							relief='groove', takefocus=0)
			cell.bind('<Button-1>', lambda e, dd=d: self.pick_day(dd))
			cell.grid(row=row, column=col)
			self.cell_bg[d] = cell.cget('bg')
			if (self.year, self.month, d) == (self.today.year, self.today.month, self.today.day):
				cell.configure(bg='#cfe2ff')
			self.cells[d] = cell
			col += 1
			if col == 7:
				col, row = 0, row + 1
		if self.day > total:
			self.day = total
		self.pick_day(self.day, focus=focus)

	def pick_day(self, day, focus=True):
		old = self._sel
		if old in self.cells:
			base = '#cfe2ff' if (self.year, self.month, old) == (self.today.year,
					self.today.month, self.today.day) else self.cell_bg.get(old)
			self.cells[old].configure(bg=base, takefocus=0, highlightthickness=0)
		self.day = day
		self._sel = day
		cell = self.cells[day]
		cell.configure(bg='#a8c8ff', takefocus=1)
		for key, dx, dy in (('<Left>', -1, 0), ('<Right>', 1, 0),
							('<Up>', 0, -7), ('<Down>', 0, 7)):
			cell.bind(key, lambda e, ddx=dx, ddy=dy: self.move_day(ddx, ddy))
		if focus:
			cell.focus_set()
		self.update_date()
		self.setup_tab_order()

	def move_day(self, dx, dy):
		total = calendar.monthrange(self.year, self.month)[1]
		new = self.day + dx + dy
		if new < 1 or new > total:
			beep()
			return
		self.pick_day(new)

	def update_date(self):
		self.date_label.config(
			text=self.loc['DateStr'] + date(self.year, self.month, self.day).strftime('%d.%m.%Y'))

	# ------------------------------------------------------------ типы меню

	def fill_types(self):
		self.type_box['values'] = [t.get('name', f'Тип {i}')
								   for i, t in enumerate(self.config_data)]
		self.typemenu = 0
		self.type_box.current(0)
		self.on_type_change()

	def on_type_change(self, _e=None):
		self.typemenu = self.type_box.current()
		for w in self.inner.winfo_children():
			w.destroy()
		self.checks, self.cb_widgets = [], []
		for i, item in enumerate(self.config_data[self.typemenu].get('items', [])):
			var = tk.BooleanVar(value=True)
			cb = tk.Checkbutton(self.inner, text=item.get('title', ''),
								variable=var, anchor='w', pady=0,
								highlightthickness=0, command=self.recalc_index)
			cb.pack(fill='x', padx=6, pady=0)
			ToolTip(cb, (lambda t=item.get('title', ''): t))
			self.checks.append((i, var))
			self.cb_widgets.append(cb)
		self.recalc_index()
		self.setup_tab_order()

	def recalc_index(self):
		self.index_str = ','.join(str(i) for i, var in self.checks if var.get())
		self.menu_label.config(text='' if self.index_str else self.loc['ErrMenuStr'])

	# ------------------------------------------------------------ директория

	def on_pick_dir(self):
		d = filedialog.askdirectory(
			initialdir=self.directory if self.directory and os.path.isdir(self.directory)
			else os.path.expanduser('~'))
		if d:
			self.directory = d
			self.dir_label.config(text=self.loc['DirStr'] + d)

	# ------------------------------------------------------------ запуск

	def on_start(self):
		produser = self.produser_edit.get().strip()
		author = self.author_edit.get().strip()
		if not self.directory or not os.path.isdir(self.directory):
			self.dir_label.config(text=self.loc['ErrDirStr'])
			return
		if not self.index_str:
			self.menu_label.config(text=self.loc['ErrMenuStr'])
			return
		self.settings.set('Directory', 'SelectDir', self.directory)
		self.settings.set('Produser', 'ProduserName', produser)
		self.settings.set('Author', 'AuthorName', author)
		self.settings.save()
		self.result = {
			'typemenu': str(self.typemenu),
			'directory': self.directory,
			'data': str(int(time.mktime((self.year, self.month, self.day,
										 0, 0, 0, 0, 0, -1)))),
			'produser': produser,
			'author': author,
			'index': self.index_str,
			'error': 0,
		}
		out_json(self.result)
		self.destroy()

	def on_cancel(self, _e=None):
		out_json({'message': 'Aborted by user', 'error': 3})
		self.destroy()

	# ------------------------------------------------------------ Tab-порядок
	# Школа -> Комбинат -> Месяц -> Год -> выбранная дата (стрелки) ->
	# Тип меню -> чекбоксы -> Выбор директории -> Запуск -> Отмена

	def tab_targets(self):
		targets = [self.produser_edit, self.author_edit,
				   self.month_box, self.year_box]
		cell = self.cells.get(self._sel)
		if cell is not None and cell.winfo_exists():
			targets.append(cell)
		targets.append(self.type_box)
		targets += self.cb_widgets
		targets += [self.btn_dir, self.btn_start, self.btn_cancel]
		return [t for t in targets if t.winfo_exists()]

	def setup_tab_order(self):
		for w in self.tab_targets():
			w.bind('<Tab>', self.on_tab)
			w.bind('<Shift-Tab>', self.on_tab_back)

	def on_tab(self, _e=None):
		targets = self.tab_targets()
		try:
			i = targets.index(self.focus_get())
		except (ValueError, KeyError):
			i = -1
		targets[(i + 1) % len(targets)].focus_set()
		return 'break'

	def on_tab_back(self, _e=None):
		targets = self.tab_targets()
		try:
			i = targets.index(self.focus_get())
		except (ValueError, KeyError):
			i = 0
		targets[(i - 1) % len(targets)].focus_set()
		return 'break'


# ---------------------------------------------------------------- main

def main():
	# stdout/stderr — всегда UTF-8, независимо от локали Windows
	if hasattr(sys.stdout, 'reconfigure'):
		sys.stdout.reconfigure(encoding='utf-8')
		sys.stderr.reconfigure(encoding='utf-8')

	ap = argparse.ArgumentParser(
		description='Диалог выбора параметров генерации PDF из сканов меню')
	ap.add_argument('--typemenu', required=True,
					help='путь к файлу menu.json с типами меню')
	ap.add_argument('--version', default='2.9.3', help='версия основной программы')
	args = ap.parse_args()


	try:
		with open(args.typemenu, encoding='utf-8-sig') as f:
			config = json.load(f)
	except Exception as e:
		fail(f'Не удалось прочитать {args.typemenu}: {e}')

	app = Dialog(config, args.version)
	app.mainloop()


if __name__ == '__main__':
	main()
