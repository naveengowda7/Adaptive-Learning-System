require('dotenv').config({ path: '.env.development' });
const mongoose = require('mongoose');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27117/ai_tutor';

const modules = [
  {
    moduleTitle: 'Variables and Data Types',
    difficulty: 'EASY',
    pedagogyType: 'content',
    source: 'curriculum',
    concepts: ['variables', 'data_types', 'type_casting'],
    contentBlocks: [
      {
        type: 'explanation',
        text: 'A variable is a named container that stores a value. In Python, you create a variable simply by assigning a value to a name using the = operator.',
        code: null,
        explanation: null,
      },
      {
        type: 'example',
        text: 'Basic variable assignment and data types',
        code: `name = "Alice"       # str\nage = 25             # int\nheight = 5.7         # float\nis_student = True    # bool\n\nprint(type(name))    # <class 'str'>\nprint(type(age))     # <class 'int'>`,
        explanation: 'Python automatically infers the type from the value you assign.',
      },
      {
        type: 'example',
        text: 'Type casting — converting between types',
        code: `age_str = "25"\nage_int = int(age_str)    # convert str → int\nprint(age_int + 1)        # 26\n\nprice = 9.99\nprint(str(price))         # "9.99"`,
        explanation: 'Use int(), float(), str(), bool() to convert between types.',
      },
    ],
    quiz: [
      {
        question: 'What is the data type of the value 3.14 in Python?',
        options: ['int', 'float', 'str', 'bool'],
        correctAnswer: 'float',
        conceptTag: 'data_types',
        difficulty: 'EASY',
      },
      {
        question: 'Which of the following correctly creates a string variable?',
        options: ['x = 42', 'x = True', 'x = "hello"', 'x = 3.14'],
        correctAnswer: 'x = "hello"',
        conceptTag: 'variables',
        difficulty: 'EASY',
      },
      {
        question: 'What does int("7") return?',
        options: ['"7"', '7', '7.0', 'Error'],
        correctAnswer: '7',
        conceptTag: 'type_casting',
        difficulty: 'EASY',
      },
      {
        question: 'What will type(True) return?',
        options: ["<class 'int'>", "<class 'str'>", "<class 'bool'>", "<class 'float'>"],
        correctAnswer: "<class 'bool'>",
        conceptTag: 'data_types',
        difficulty: 'EASY',
      },
      {
        question: 'Which function converts a number to a string?',
        options: ['int()', 'float()', 'str()', 'bool()'],
        correctAnswer: 'str()',
        conceptTag: 'type_casting',
        difficulty: 'EASY',
      },
    ],
    codingProblems: [
      {
        title: 'Type Converter',
        description: 'Write a function that takes a string number and returns it as an integer plus 10.\n\nExample:\n  convert("5") → 15\n  convert("20") → 30',
        starterCode: 'def convert(s):\n    # your code here\n    pass',
        testCases: [
          { input: 'convert("5")', expectedOutput: '15' },
          { input: 'convert("20")', expectedOutput: '30' },
          { input: 'convert("0")', expectedOutput: '10' },
        ],
        conceptTag: 'type_casting',
        difficulty: 'EASY',
      },
    ],
  },

  {
    moduleTitle: 'Conditionals and Boolean Logic',
    difficulty: 'EASY',
    pedagogyType: 'content',
    source: 'curriculum',
    concepts: ['conditionals', 'boolean_logic', 'comparison_operators'],
    contentBlocks: [
      {
        type: 'explanation',
        text: 'Conditionals let your program make decisions. The if/elif/else structure evaluates boolean expressions and runs different code based on the result.',
        code: null,
        explanation: null,
      },
      {
        type: 'example',
        text: 'Basic if/elif/else',
        code: `score = 75\n\nif score >= 90:\n    print("A")\nelif score >= 70:\n    print("B")\nelse:\n    print("C")`,
        explanation: 'Python evaluates conditions top to bottom and runs the first matching block.',
      },
      {
        type: 'example',
        text: 'Boolean operators: and, or, not',
        code: `age = 20\nhas_id = True\n\nif age >= 18 and has_id:\n    print("Entry allowed")\n\nif not has_id or age < 18:\n    print("Entry denied")`,
        explanation: 'Combine conditions with and, or, not for complex logic.',
      },
    ],
    quiz: [
      {
        question: 'What does the following print?\nx = 10\nif x > 5:\n    print("big")\nelse:\n    print("small")',
        options: ['small', 'big', 'Nothing', 'Error'],
        correctAnswer: 'big',
        conceptTag: 'conditionals',
        difficulty: 'EASY',
      },
      {
        question: 'Which operator checks if two values are equal?',
        options: ['=', '==', '!=', '>='],
        correctAnswer: '==',
        conceptTag: 'comparison_operators',
        difficulty: 'EASY',
      },
      {
        question: 'What is the result of: True and False?',
        options: ['True', 'False', '1', '0'],
        correctAnswer: 'False',
        conceptTag: 'boolean_logic',
        difficulty: 'EASY',
      },
      {
        question: 'What is the result of: not True?',
        options: ['True', 'False', 'None', 'Error'],
        correctAnswer: 'False',
        conceptTag: 'boolean_logic',
        difficulty: 'EASY',
      },
      {
        question: 'Which keyword handles a second condition after if?',
        options: ['else', 'then', 'elif', 'when'],
        correctAnswer: 'elif',
        conceptTag: 'conditionals',
        difficulty: 'EASY',
      },
    ],
    codingProblems: [
      {
        title: 'Grade Calculator',
        description: 'Write a function that returns a letter grade.\n  90+ → "A", 80+ → "B", 70+ → "C", 60+ → "D", below 60 → "F"\n\nExample:\n  grade(95) → "A"\n  grade(73) → "C"',
        starterCode: 'def grade(score):\n    # your code here\n    pass',
        testCases: [
          { input: 'grade(95)', expectedOutput: 'A' },
          { input: 'grade(73)', expectedOutput: 'C' },
          { input: 'grade(55)', expectedOutput: 'F' },
        ],
        conceptTag: 'conditionals',
        difficulty: 'EASY',
      },
    ],
  },

  {
    moduleTitle: 'Loops — for and while',
    difficulty: 'EASY',
    pedagogyType: 'content',
    source: 'curriculum',
    concepts: ['for_loops', 'while_loops', 'range', 'loop_control'],
    contentBlocks: [
      {
        type: 'explanation',
        text: 'Loops let you repeat code. A for loop iterates over a sequence. A while loop repeats as long as a condition is true.',
        code: null,
        explanation: null,
      },
      {
        type: 'example',
        text: 'for loop with range()',
        code: `for i in range(5):\n    print(i)   # 0 1 2 3 4\n\nfor i in range(1, 6):\n    print(i)   # 1 2 3 4 5`,
        explanation: 'range(stop) or range(start, stop) generates a sequence of integers.',
      },
      {
        type: 'example',
        text: 'while loop and loop control',
        code: `count = 0\nwhile count < 3:\n    print(count)\n    count += 1\n\n# break exits early, continue skips to next iteration\nfor i in range(10):\n    if i == 5:\n        break\n    print(i)`,
        explanation: 'Use break to exit a loop early, continue to skip the rest of the current iteration.',
      },
    ],
    quiz: [
      {
        question: 'How many times does this loop run?\nfor i in range(3):\n    print(i)',
        options: ['2', '3', '4', '0'],
        correctAnswer: '3',
        conceptTag: 'for_loops',
        difficulty: 'EASY',
      },
      {
        question: 'What does range(2, 5) produce?',
        options: ['[2, 3, 4, 5]', '[2, 3, 4]', '[1, 2, 3, 4]', '[2, 5]'],
        correctAnswer: '[2, 3, 4]',
        conceptTag: 'range',
        difficulty: 'EASY',
      },
      {
        question: 'Which keyword immediately exits a loop?',
        options: ['exit', 'stop', 'break', 'return'],
        correctAnswer: 'break',
        conceptTag: 'loop_control',
        difficulty: 'EASY',
      },
      {
        question: 'A while loop continues as long as its condition is:',
        options: ['False', 'True', 'None', 'Zero'],
        correctAnswer: 'True',
        conceptTag: 'while_loops',
        difficulty: 'EASY',
      },
      {
        question: 'What does "continue" do in a loop?',
        options: ['Exits the loop', 'Skips to the next iteration', 'Restarts the loop', 'Does nothing'],
        correctAnswer: 'Skips to the next iteration',
        conceptTag: 'loop_control',
        difficulty: 'EASY',
      },
    ],
    codingProblems: [
      {
        title: 'Sum of Range',
        description: 'Write a function that returns the sum of all integers from 1 to n (inclusive).\n\nExample:\n  sum_range(5) → 15\n  sum_range(10) → 55',
        starterCode: 'def sum_range(n):\n    # your code here\n    pass',
        testCases: [
          { input: 'sum_range(5)', expectedOutput: '15' },
          { input: 'sum_range(10)', expectedOutput: '55' },
          { input: 'sum_range(1)', expectedOutput: '1' },
        ],
        conceptTag: 'for_loops',
        difficulty: 'EASY',
      },
    ],
  },

  {
    moduleTitle: 'Lists and List Operations',
    difficulty: 'MEDIUM',
    pedagogyType: 'content',
    source: 'curriculum',
    concepts: ['lists', 'indexing', 'slicing', 'list_methods', 'list_comprehension'],
    contentBlocks: [
      {
        type: 'explanation',
        text: 'A list is an ordered, mutable collection of items. Lists can hold items of any type and support indexing, slicing, and many built-in methods.',
        code: null,
        explanation: null,
      },
      {
        type: 'example',
        text: 'Creating lists, indexing, and slicing',
        code: `fruits = ["apple", "banana", "cherry"]\nprint(fruits[0])      # apple\nprint(fruits[-1])     # cherry\nprint(fruits[0:2])    # ['apple', 'banana']`,
        explanation: 'Indexing starts at 0. Negative indices count from the end. Slicing returns a sublist.',
      },
      {
        type: 'example',
        text: 'List methods',
        code: `nums = [3, 1, 4, 1, 5]\nnums.append(9)        # [3, 1, 4, 1, 5, 9]\nnums.sort()           # [1, 1, 3, 4, 5, 9]\nnums.remove(1)        # removes first 1\nprint(len(nums))      # 5`,
        explanation: 'append adds to the end, sort reorders in place, remove deletes the first matching value.',
      },
      {
        type: 'example',
        text: 'List comprehensions',
        code: `squares = [x**2 for x in range(5)]\nprint(squares)        # [0, 1, 4, 9, 16]\n\nevens = [x for x in range(10) if x % 2 == 0]\nprint(evens)          # [0, 2, 4, 6, 8]`,
        explanation: 'List comprehensions create lists in a single readable line.',
      },
    ],
    quiz: [
      {
        question: 'What does fruits[-1] return for fruits = ["a","b","c"]?',
        options: ['a', 'b', 'c', 'Error'],
        correctAnswer: 'c',
        conceptTag: 'indexing',
        difficulty: 'EASY',
      },
      {
        question: 'What does [1,2,3,4,5][1:3] return?',
        options: ['[1, 2]', '[2, 3]', '[2, 3, 4]', '[1, 2, 3]'],
        correctAnswer: '[2, 3]',
        conceptTag: 'slicing',
        difficulty: 'MEDIUM',
      },
      {
        question: 'Which method adds an item to the end of a list?',
        options: ['add()', 'insert()', 'append()', 'push()'],
        correctAnswer: 'append()',
        conceptTag: 'list_methods',
        difficulty: 'EASY',
      },
      {
        question: 'What does [x*2 for x in [1,2,3]] produce?',
        options: ['[1,2,3]', '[2,4,6]', '[1,4,9]', '[3,6,9]'],
        correctAnswer: '[2,4,6]',
        conceptTag: 'list_comprehension',
        difficulty: 'MEDIUM',
      },
      {
        question: 'What is the index of the first element in a Python list?',
        options: ['1', '-1', '0', 'None'],
        correctAnswer: '0',
        conceptTag: 'indexing',
        difficulty: 'EASY',
      },
    ],
    codingProblems: [
      {
        title: 'Even Numbers Filter',
        description: 'Write a function that takes a list of integers and returns a new list containing only the even numbers, using a list comprehension.\n\nExample:\n  evens([1,2,3,4,5,6]) → [2, 4, 6]\n  evens([1,3,5]) → []',
        starterCode: 'def evens(nums):\n    # your code here\n    pass',
        testCases: [
          { input: 'evens([1,2,3,4,5,6])', expectedOutput: '[2, 4, 6]' },
          { input: 'evens([1,3,5])', expectedOutput: '[]' },
          { input: 'evens([2,4,6])', expectedOutput: '[2, 4, 6]' },
        ],
        conceptTag: 'list_comprehension',
        difficulty: 'MEDIUM',
      },
    ],
  },

  {
    moduleTitle: 'Dictionaries and Sets',
    difficulty: 'MEDIUM',
    pedagogyType: 'content',
    source: 'curriculum',
    concepts: ['dictionaries', 'dict_methods', 'sets', 'key_value'],
    contentBlocks: [
      {
        type: 'explanation',
        text: 'A dictionary stores key-value pairs, allowing fast lookup by key. A set is an unordered collection of unique values.',
        code: null,
        explanation: null,
      },
      {
        type: 'example',
        text: 'Creating and accessing dictionaries',
        code: `person = {"name": "Alice", "age": 25, "city": "NYC"}\nprint(person["name"])       # Alice\nprint(person.get("job", "Unknown"))  # Unknown\n\nperson["email"] = "a@b.com"  # add new key\ndel person["city"]           # remove key`,
        explanation: 'Use [] to access by key, .get() to provide a default if key is missing.',
      },
      {
        type: 'example',
        text: 'Dictionary methods and sets',
        code: `d = {"a": 1, "b": 2, "c": 3}\nprint(d.keys())    # dict_keys(['a','b','c'])\nprint(d.values())  # dict_values([1,2,3])\nprint(d.items())   # dict_items([...])\n\nunique = {1, 2, 2, 3, 3, 3}\nprint(unique)      # {1, 2, 3}`,
        explanation: 'Sets automatically remove duplicates. Dictionaries expose keys(), values(), items() for iteration.',
      },
    ],
    quiz: [
      {
        question: 'How do you access the value for key "age" in dict d?',
        options: ['d.age', 'd["age"]', 'd->age', 'get(d, "age")'],
        correctAnswer: 'd["age"]',
        conceptTag: 'key_value',
        difficulty: 'EASY',
      },
      {
        question: 'What does {1, 2, 2, 3} evaluate to?',
        options: ['{1, 2, 2, 3}', '{1, 2, 3}', '[1, 2, 3]', 'Error'],
        correctAnswer: '{1, 2, 3}',
        conceptTag: 'sets',
        difficulty: 'EASY',
      },
      {
        question: 'Which method returns all key-value pairs as tuples?',
        options: ['keys()', 'values()', 'items()', 'pairs()'],
        correctAnswer: 'items()',
        conceptTag: 'dict_methods',
        difficulty: 'MEDIUM',
      },
      {
        question: 'What does d.get("missing", 0) return if "missing" is not in d?',
        options: ['None', 'Error', '0', '"missing"'],
        correctAnswer: '0',
        conceptTag: 'dict_methods',
        difficulty: 'MEDIUM',
      },
      {
        question: 'Which of these is a valid dictionary?',
        options: ['{"a", "b"}', '[1: "a", 2: "b"]', '{"a": 1, "b": 2}', '("a": 1)'],
        correctAnswer: '{"a": 1, "b": 2}',
        conceptTag: 'dictionaries',
        difficulty: 'EASY',
      },
    ],
    codingProblems: [
      {
        title: 'Word Counter',
        description: 'Write a function that counts how many times each word appears in a list and returns a dictionary.\n\nExample:\n  count_words(["hi","hi","bye"]) → {"hi": 2, "bye": 1}',
        starterCode: 'def count_words(words):\n    # your code here\n    pass',
        testCases: [
          { input: 'count_words(["hi","hi","bye"])', expectedOutput: "{'hi': 2, 'bye': 1}" },
          { input: 'count_words(["a","b","a","c","b","a"])', expectedOutput: "{'a': 3, 'b': 2, 'c': 1}" },
          { input: 'count_words(["x"])', expectedOutput: "{'x': 1}" },
        ],
        conceptTag: 'dictionaries',
        difficulty: 'MEDIUM',
      },
    ],
  },

  {
    moduleTitle: 'Functions',
    difficulty: 'MEDIUM',
    pedagogyType: 'content',
    source: 'curriculum',
    concepts: ['functions', 'parameters', 'return_values', 'scope', 'default_args'],
    contentBlocks: [
      {
        type: 'explanation',
        text: 'A function is a reusable block of code that performs a specific task. Functions accept parameters as inputs and can return values as output.',
        code: null,
        explanation: null,
      },
      {
        type: 'example',
        text: 'Defining and calling functions',
        code: `def greet(name):\n    return f"Hello, {name}!"\n\nprint(greet("Alice"))   # Hello, Alice!\nprint(greet("Bob"))     # Hello, Bob!`,
        explanation: 'Use def to define a function, return to send back a value.',
      },
      {
        type: 'example',
        text: 'Default arguments and scope',
        code: `def power(base, exp=2):    # exp has a default value\n    return base ** exp\n\nprint(power(3))     # 9  (uses default exp=2)\nprint(power(2, 10)) # 1024\n\nx = 10  # global scope\ndef show():\n    y = 20  # local scope — only exists inside show()\n    print(x, y)\nshow()`,
        explanation: 'Default args make parameters optional. Variables inside a function are local; they cannot be accessed outside.',
      },
    ],
    quiz: [
      {
        question: 'What keyword defines a function in Python?',
        options: ['function', 'func', 'def', 'define'],
        correctAnswer: 'def',
        conceptTag: 'functions',
        difficulty: 'EASY',
      },
      {
        question: 'What does return do?',
        options: ['Prints a value', 'Sends a value back to the caller', 'Ends the program', 'Loops back'],
        correctAnswer: 'Sends a value back to the caller',
        conceptTag: 'return_values',
        difficulty: 'EASY',
      },
      {
        question: 'In def add(a, b=5), what is b=5?',
        options: ['A global variable', 'A default argument', 'A return value', 'An error'],
        correctAnswer: 'A default argument',
        conceptTag: 'default_args',
        difficulty: 'MEDIUM',
      },
      {
        question: 'A variable defined inside a function is:',
        options: ['Global', 'Local', 'Static', 'Public'],
        correctAnswer: 'Local',
        conceptTag: 'scope',
        difficulty: 'MEDIUM',
      },
      {
        question: 'What is the output of power(4) given def power(n, exp=2): return n**exp?',
        options: ['4', '8', '16', '2'],
        correctAnswer: '16',
        conceptTag: 'default_args',
        difficulty: 'MEDIUM',
      },
    ],
    codingProblems: [
      {
        title: 'Factorial',
        description: 'Write a function that computes the factorial of n.\n  factorial(0) → 1\n  factorial(5) → 120',
        starterCode: 'def factorial(n):\n    # your code here\n    pass',
        testCases: [
          { input: 'factorial(0)', expectedOutput: '1' },
          { input: 'factorial(5)', expectedOutput: '120' },
          { input: 'factorial(3)', expectedOutput: '6' },
        ],
        conceptTag: 'functions',
        difficulty: 'MEDIUM',
      },
    ],
  },

  {
    moduleTitle: 'Classes and Object-Oriented Programming',
    difficulty: 'HARD',
    pedagogyType: 'content',
    source: 'curriculum',
    concepts: ['classes', 'objects', 'methods', 'inheritance', 'encapsulation'],
    contentBlocks: [
      {
        type: 'explanation',
        text: 'A class is a blueprint for creating objects. Objects bundle data (attributes) and behaviour (methods) together. Inheritance lets a class reuse and extend another class.',
        code: null,
        explanation: null,
      },
      {
        type: 'example',
        text: 'Defining a class',
        code: `class Dog:\n    def __init__(self, name, breed):\n        self.name = name\n        self.breed = breed\n\n    def bark(self):\n        return f"{self.name} says Woof!"\n\ndog = Dog("Rex", "Labrador")\nprint(dog.bark())    # Rex says Woof!`,
        explanation: '__init__ is the constructor, called when you create an object. self refers to the current instance.',
      },
      {
        type: 'example',
        text: 'Inheritance',
        code: `class Animal:\n    def __init__(self, name):\n        self.name = name\n    def speak(self):\n        return "..."\n\nclass Cat(Animal):\n    def speak(self):          # override parent method\n        return f"{self.name} says Meow!"\n\nc = Cat("Whiskers")\nprint(c.speak())   # Whiskers says Meow!`,
        explanation: 'A child class inherits all parent attributes and methods, and can override them.',
      },
    ],
    quiz: [
      {
        question: 'What is __init__ in a Python class?',
        options: ['A destructor', 'A constructor called on creation', 'A class variable', 'An inherited method'],
        correctAnswer: 'A constructor called on creation',
        conceptTag: 'classes',
        difficulty: 'MEDIUM',
      },
      {
        question: 'What does self refer to inside a class method?',
        options: ['The class itself', 'The current instance', 'The parent class', 'Nothing'],
        correctAnswer: 'The current instance',
        conceptTag: 'objects',
        difficulty: 'MEDIUM',
      },
      {
        question: 'What is inheritance?',
        options: [
          'Copying code from another file',
          'A class acquiring properties from another class',
          'Defining variables inside a function',
          'A loop that inherits values',
        ],
        correctAnswer: 'A class acquiring properties from another class',
        conceptTag: 'inheritance',
        difficulty: 'MEDIUM',
      },
      {
        question: 'How do you define a method inside a class?',
        options: ['function method(self):', 'def method(self):', 'method = def(self):', 'class method():'],
        correctAnswer: 'def method(self):',
        conceptTag: 'methods',
        difficulty: 'EASY',
      },
      {
        question: 'Encapsulation means:',
        options: [
          'Inheriting from multiple classes',
          'Bundling data and methods together',
          'Writing functions outside classes',
          'Converting types',
        ],
        correctAnswer: 'Bundling data and methods together',
        conceptTag: 'encapsulation',
        difficulty: 'MEDIUM',
      },
    ],
    codingProblems: [
      {
        title: 'Rectangle Class',
        description: 'Create a Rectangle class with width and height. Add an area() method that returns the area.\n\nExample:\n  r = Rectangle(3, 4)\n  r.area() → 12',
        starterCode: 'class Rectangle:\n    def __init__(self, width, height):\n        # your code here\n        pass\n\n    def area(self):\n        # your code here\n        pass',
        testCases: [
          { input: 'Rectangle(3, 4).area()', expectedOutput: '12' },
          { input: 'Rectangle(5, 5).area()', expectedOutput: '25' },
          { input: 'Rectangle(2, 10).area()', expectedOutput: '20' },
        ],
        conceptTag: 'classes',
        difficulty: 'MEDIUM',
      },
    ],
  },

  {
    moduleTitle: 'Exception Handling',
    difficulty: 'MEDIUM',
    pedagogyType: 'content',
    source: 'curriculum',
    concepts: ['exceptions', 'try_except', 'raise', 'finally', 'custom_exceptions'],
    contentBlocks: [
      {
        type: 'explanation',
        text: 'Exceptions are errors that occur at runtime. Python uses try/except to catch and handle them gracefully, preventing your program from crashing.',
        code: null,
        explanation: null,
      },
      {
        type: 'example',
        text: 'try/except/finally',
        code: `try:\n    result = 10 / 0\nexcept ZeroDivisionError as e:\n    print(f"Error: {e}")\nfinally:\n    print("This always runs")\n\n# Handling multiple exceptions\ntry:\n    x = int("abc")\nexcept (ValueError, TypeError) as e:\n    print(f"Conversion error: {e}")`,
        explanation: 'The finally block always executes, whether or not an exception occurred.',
      },
      {
        type: 'example',
        text: 'Raising and custom exceptions',
        code: `def divide(a, b):\n    if b == 0:\n        raise ValueError("Cannot divide by zero")\n    return a / b\n\nclass InsufficientFundsError(Exception):\n    pass\n\ndef withdraw(amount, balance):\n    if amount > balance:\n        raise InsufficientFundsError("Not enough funds")\n    return balance - amount`,
        explanation: 'raise lets you throw exceptions manually. Custom exceptions extend the base Exception class.',
      },
    ],
    quiz: [
      {
        question: 'Which block catches an exception?',
        options: ['try', 'except', 'finally', 'catch'],
        correctAnswer: 'except',
        conceptTag: 'try_except',
        difficulty: 'EASY',
      },
      {
        question: 'What does the finally block do?',
        options: ['Only runs if no error', 'Only runs if there is an error', 'Always runs', 'Never runs'],
        correctAnswer: 'Always runs',
        conceptTag: 'finally',
        difficulty: 'EASY',
      },
      {
        question: 'How do you manually trigger an exception?',
        options: ['throw', 'raise', 'error', 'except'],
        correctAnswer: 'raise',
        conceptTag: 'raise',
        difficulty: 'EASY',
      },
      {
        question: 'Which exception is raised when dividing by zero?',
        options: ['ValueError', 'TypeError', 'ZeroDivisionError', 'ArithmeticError'],
        correctAnswer: 'ZeroDivisionError',
        conceptTag: 'exceptions',
        difficulty: 'MEDIUM',
      },
      {
        question: 'Custom exceptions should inherit from:',
        options: ['object', 'BaseError', 'Exception', 'Error'],
        correctAnswer: 'Exception',
        conceptTag: 'custom_exceptions',
        difficulty: 'MEDIUM',
      },
    ],
    codingProblems: [
      {
        title: 'Safe Division',
        description: 'Write a function safe_divide(a, b) that returns a/b but catches ZeroDivisionError and returns 0 instead.\n\nExample:\n  safe_divide(10, 2) → 5.0\n  safe_divide(5, 0) → 0',
        starterCode: 'def safe_divide(a, b):\n    # your code here\n    pass',
        testCases: [
          { input: 'safe_divide(10, 2)', expectedOutput: '5.0' },
          { input: 'safe_divide(5, 0)', expectedOutput: '0' },
          { input: 'safe_divide(9, 3)', expectedOutput: '3.0' },
        ],
        conceptTag: 'try_except',
        difficulty: 'MEDIUM',
      },
    ],
  },

  {
    moduleTitle: 'File I/O and JSON',
    difficulty: 'HARD',
    pedagogyType: 'content',
    source: 'curriculum',
    concepts: ['file_io', 'context_managers', 'read_write', 'json'],
    contentBlocks: [
      {
        type: 'explanation',
        text: 'File I/O allows your program to read from and write to files on disk. The with statement (context manager) ensures files are properly closed after use.',
        code: null,
        explanation: null,
      },
      {
        type: 'example',
        text: 'Reading and writing files',
        code: `# Writing to a file\nwith open("output.txt", "w") as f:\n    f.write("Hello, file!")\n\n# Reading from a file\nwith open("output.txt", "r") as f:\n    content = f.read()\n    print(content)   # Hello, file!`,
        explanation: 'Mode "w" writes (overwrites), "r" reads, "a" appends. The with statement auto-closes the file.',
      },
      {
        type: 'example',
        text: 'Working with JSON',
        code: `import json\n\n# Python dict → JSON string\ndata = {"name": "Alice", "age": 25}\njson_str = json.dumps(data)\nprint(json_str)   # {"name": "Alice", "age": 25}\n\n# JSON string → Python dict\nparsed = json.loads(json_str)\nprint(parsed["name"])  # Alice`,
        explanation: 'json.dumps() serializes to a string, json.loads() parses a string back to a dict.',
      },
    ],
    quiz: [
      {
        question: 'What mode opens a file for writing in Python?',
        options: ['"r"', '"w"', '"x"', '"b"'],
        correctAnswer: '"w"',
        conceptTag: 'read_write',
        difficulty: 'EASY',
      },
      {
        question: 'What does the "with" statement ensure?',
        options: ['File is read', 'File is created', 'File is properly closed', 'File is encrypted'],
        correctAnswer: 'File is properly closed',
        conceptTag: 'context_managers',
        difficulty: 'EASY',
      },
      {
        question: 'Which function converts a Python dict to a JSON string?',
        options: ['json.loads()', 'json.dumps()', 'json.read()', 'json.encode()'],
        correctAnswer: 'json.dumps()',
        conceptTag: 'json',
        difficulty: 'MEDIUM',
      },
      {
        question: 'Which function parses a JSON string into a Python object?',
        options: ['json.parse()', 'json.decode()', 'json.loads()', 'json.read()'],
        correctAnswer: 'json.loads()',
        conceptTag: 'json',
        difficulty: 'MEDIUM',
      },
      {
        question: 'What does mode "a" do when opening a file?',
        options: ['Overwrites the file', 'Creates a new file only', 'Appends to the end', 'Reads the file'],
        correctAnswer: 'Appends to the end',
        conceptTag: 'read_write',
        difficulty: 'MEDIUM',
      },
    ],
    codingProblems: [
      {
        title: 'JSON Serializer',
        description: 'Write a function that takes a dictionary and returns it as a JSON-formatted string.\n\nExample:\n  to_json({"a": 1}) → \'{"a": 1}\'',
        starterCode: 'import json\n\ndef to_json(data):\n    # your code here\n    pass',
        testCases: [
          { input: 'to_json({"a": 1})', expectedOutput: '{"a": 1}' },
          { input: 'to_json({"x": "hello"})', expectedOutput: '{"x": "hello"}' },
          { input: 'to_json({"n": 1, "m": 2})', expectedOutput: '{"n": 1, "m": 2}' },
        ],
        conceptTag: 'json',
        difficulty: 'MEDIUM',
      },
    ],
  },
];

async function seed() {
  try {
    await mongoose.connect(MONGO_URI);
    console.log('[SEED] Connected to MongoDB');

    const Module = require('./src/models/Module');

    await Module.deleteMany({ source: 'curriculum' });
    const inserted = await Module.insertMany(modules);

    console.log(`[SEED] ✓ Inserted ${inserted.length} curriculum modules`);
    inserted.forEach(m => console.log(`  - [${m._id}] ${m.moduleTitle}`));

    process.exit(0);
  } catch (err) {
    console.error('[SEED] Failed:', err.message);
    process.exit(1);
  }
}

seed();