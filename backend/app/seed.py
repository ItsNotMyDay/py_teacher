from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import DEMO_USER_NAME
from app.database import Base, SessionLocal, engine
from app.models import Course, Exercise, Lesson, Topic, User


LESSONS = [
    {
        "topic": "Основы Python",
        "description": "Первые шаги: вывод, переменные и управляющая логика.",
        "items": [
            {
                "slug": "hello-python", "title": "Первый запуск Python",
                "summary": "Как программа выполняется и как выводить результат.", "minutes": 10,
                "content": "## Как работает программа\n\nPython выполняет инструкции последовательно — сверху вниз. Функция print() выводит значение в стандартный поток вывода. Платформа сравнивает его с ожидаемым результатом.\n\nПример:\n\n    print('Hello, world!')\n\nТекстовые значения записывают в кавычках. Скобки после имени функции содержат аргументы.\n\n### Попробуйте\n\nИзмените стартовый код так, чтобы программа вывела ровно одну строку Hello, Python!. Регистр букв и знаки препинания имеют значение.",
                "task": "Напишите программу, которая выводит ровно одну строку: Hello, Python!.",
                "starter": "# Напишите решение ниже\n",
                "reference": "print('Hello, Python!')\n", "expected": "Hello, Python!\n",
            },
            {
                "slug": "variables-and-types", "title": "Переменные и типы данных",
                "summary": "Сохраняем значения и используем их в выражениях.", "minutes": 15,
                "content": "## Переменные\n\nПеременная — это имя, связанное со значением. В Python не нужно заранее объявлять тип: он определяется автоматически.\n\n    name = 'Аня'       # str — строка\n    age = 21           # int — целое число\n    height = 1.68      # float — число с дробной частью\n    is_student = True  # bool — логическое значение\n\nДля вставки значений в строку удобно использовать f-строки: print(f'Привет, {name}!').\n\n### Попробуйте\n\nСоздайте переменную name со значением Аня и выведите Привет, Аня!.",
                "task": "Создайте переменную name со значением Аня и выведите Привет, Аня!.",
                "starter": "name = 'Аня'\n# Выведите приветствие\n",
                "reference": "name = 'Аня'\nprint(f'Привет, {name}!')\n", "expected": "Привет, Аня!\n",
            },
            {
                "slug": "conditions", "title": "Условия if / elif / else",
                "summary": "Выбираем действия в зависимости от данных.", "minutes": 15,
                "content": "## Ветвление\n\nУсловная конструкция позволяет выполнять разные блоки кода в зависимости от истинности выражения.\n\n    temperature = 18\n    if temperature >= 25:\n        print('Жарко')\n    elif temperature >= 15:\n        print('Комфортно')\n    else:\n        print('Прохладно')\n\nПосле if, elif и else ставится двоеточие. Блоки выделяются отступами — обычно четырьмя пробелами. Операторы сравнения: ==, !=, <, <=, > и >=.\n\n### Попробуйте\n\nДля temperature = 18 выведите Комфортно, если температура не ниже 15, но ниже 25.",
                "task": "Для temperature = 18 выведите Комфортно, если значение находится в диапазоне от 15 включительно до 25 не включительно.",
                "starter": "temperature = 18\n# Добавьте условие\n",
                "reference": "temperature = 18\nif 15 <= temperature < 25:\n    print('Комфортно')\nelse:\n    print('Другая температура')\n", "expected": "Комфортно\n",
            },
            {
                "slug": "loops", "title": "Циклы for и while",
                "summary": "Повторяем действия и обрабатываем последовательности.", "minutes": 20,
                "content": "## Цикл for\n\nЦикл for перебирает элементы последовательности. range(начало, конец) генерирует числа до конечной границы, не включая её.\n\n    for number in range(1, 4):\n        print(number)\n\nЦикл while выполняется, пока условие истинно. Важно менять состояние внутри цикла, иначе он может стать бесконечным. break завершает цикл, continue переходит к следующей итерации.\n\n### Попробуйте\n\nДан список [2, 4, 6, 8]. С помощью for найдите сумму чисел, не используя готовую функцию sum().",
                "task": "С помощью цикла for вычислите сумму элементов списка numbers и выведите её. Не используйте sum().",
                "starter": "numbers = [2, 4, 6, 8]\ntotal = 0\n# Добавьте цикл\n",
                "reference": "numbers = [2, 4, 6, 8]\ntotal = 0\nfor number in numbers:\n    total += number\nprint(total)\n", "expected": "20\n",
            },
        ],
    },
    {
        "topic": "Структуры данных",
        "description": "Работа с коллекциями и хранение связанных значений.",
        "items": [
            {
                "slug": "lists", "title": "Списки", "summary": "Храним наборы значений и меняем их.", "minutes": 20,
                "content": "## Списки\n\nСписок (list) хранит упорядоченную последовательность значений. Он изменяемый: элементы можно добавлять, удалять и заменять.\n\n    tasks = ['прочитать', 'потренироваться']\n    tasks.append('повторить')\n    print(tasks[0])\n\nИндексация начинается с нуля. Отрицательный индекс -1 обозначает последний элемент. Полезные операции: append(), extend(), remove(), pop(), sort() и len().\n\n### Попробуйте\n\nДобавьте строку тесты в список tasks, затем выведите количество элементов.",
                "task": "Добавьте тесты в список tasks и выведите количество элементов.",
                "starter": "tasks = ['прочитать', 'потренироваться']\n# Обновите список\n",
                "reference": "tasks = ['прочитать', 'потренироваться']\ntasks.append('тесты')\nprint(len(tasks))\n", "expected": "3\n",
            },
            {
                "slug": "dictionaries", "title": "Словари",
                "summary": "Храним данные в формате ключ — значение.", "minutes": 20,
                "content": "## Словари\n\nСловарь (dict) связывает ключи со значениями. Ключи уникальны, а доступ к значению выполняется по ключу.\n\n    user = {'name': 'Алекс', 'role': 'intern'}\n    print(user['name'])\n    user['active'] = True\n\nМетод get() безопасно возвращает значение или значение по умолчанию, если ключ отсутствует. items() позволяет перебрать пары ключ — значение.\n\n### Попробуйте\n\nДобавьте в словарь user ключ active со значением True и выведите его.",
                "task": "Добавьте в словарь ключ active со значением True, затем выведите значение по этому ключу.",
                "starter": "user = {'name': 'Алекс', 'role': 'intern'}\n# Добавьте поле active\n",
                "reference": "user = {'name': 'Алекс', 'role': 'intern'}\nuser['active'] = True\nprint(user['active'])\n", "expected": "True\n",
            },
        ],
    },
    {
        "topic": "Функции и надёжность",
        "description": "Повторное использование кода и обработка ошибок.",
        "items": [
            {
                "slug": "functions", "title": "Функции", "summary": "Разбиваем программу на переиспользуемые части.", "minutes": 25,
                "content": "## Функции\n\nФункция — именованный блок кода, который можно вызывать многократно. Объявление начинается с def.\n\n    def greet(name):\n        return f'Привет, {name}!'\n\nПараметры принимают входные значения, return возвращает результат. Функции помогают разделять ответственность, тестировать отдельные части программы и избегать дублирования.\n\n### Попробуйте\n\nНапишите функцию multiply, которая принимает два числа и возвращает их произведение. Вызовите её для 6 и 7.",
                "task": "Определите multiply(a, b), возвращающую произведение аргументов. Выведите результат вызова multiply(6, 7).",
                "starter": "def multiply(a, b):\n    # Верните произведение\n    pass\n\nprint(multiply(6, 7))\n",
                "reference": "def multiply(a, b):\n    return a * b\n\nprint(multiply(6, 7))\n", "expected": "42\n",
            },
            {
                "slug": "exceptions", "title": "Исключения", "summary": "Обрабатываем ожидаемые ошибки без падения программы.", "minutes": 25,
                "content": "## Обработка исключений\n\nОшибки времени выполнения представлены исключениями. Конструкция try/except позволяет обработать известную ошибочную ситуацию.\n\n    try:\n        value = int('42')\n    except ValueError:\n        print('Некорректное число')\n    else:\n        print(value)\n\nПерехватывайте конкретные типы исключений, например ValueError или FileNotFoundError. Слишком общий except Exception может скрыть настоящую проблему.\n\n### Попробуйте\n\nПреобразуйте строку not-a-number в число. Перехватите ValueError и выведите Некорректное число.",
                "task": "Вызовите int() для строки not-a-number. Перехватите ValueError и выведите Некорректное число.",
                "starter": "value = 'not-a-number'\n# Добавьте обработку ошибки\n",
                "reference": "value = 'not-a-number'\ntry:\n    number = int(value)\nexcept ValueError:\n    print('Некорректное число')\n", "expected": "Некорректное число\n",
            },
        ],
    },
]


def seed_database(db: Session) -> None:
    if db.scalar(select(User).where(User.username == "demo")) is None:
        db.add(User(username="demo", display_name=DEMO_USER_NAME))

    course = db.scalar(select(Course).where(Course.slug == "python-foundations"))
    if course is None:
        course = Course(
            slug="python-foundations",
            title="Python: от Intern до Midl",
            description="Практический маршрут: основы языка, структуры данных, функции и обработка ошибок. Теория закрепляется небольшими задачами прямо в браузере.",
            level="Intern",
        )
        db.add(course)
        db.flush()

        for topic_index, topic_data in enumerate(LESSONS):
            topic = Topic(
                course_id=course.id,
                title=topic_data["topic"],
                description=topic_data["description"],
                position=topic_index,
            )
            db.add(topic)
            db.flush()
            for lesson_index, item in enumerate(topic_data["items"]):
                lesson = Lesson(
                    topic_id=topic.id,
                    slug=item["slug"],
                    title=item["title"],
                    summary=item["summary"],
                    content=item["content"],
                    estimated_minutes=item["minutes"],
                    position=lesson_index,
                )
                db.add(lesson)
                db.flush()
                db.add(Exercise(
                    lesson_id=lesson.id,
                    title=item["title"],
                    instructions=item["task"],
                    kind="preset",
                    level="Intern",
                    starter_code=item["starter"],
                    reference_code=item["reference"],
                    expected_output=item["expected"],
                    timeout_seconds=5,
                ))
    db.commit()


if __name__ == "__main__":
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as session:
        seed_database(session)
