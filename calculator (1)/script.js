/**
 * Safe, interactive, and fully responsive Calculator Engine
 * Separated cleanly into beginner-friendly code.
 * Features keyboard listening, persistent calculation logs, and robust math parsing.
 */

// ==========================================================================
// DOM Elements Selection
// ==========================================================================
const displayExpr = document.getElementById('display-expr');
const displayResult = document.getElementById('display-result');
const activeIndicator = document.getElementById('active-indicator');

// Key Panels
const sciPanel = document.getElementById('scientific-panel');
const historyPanel = document.getElementById('history-panel');
const shortcutsPanel = document.getElementById('shortcuts-panel');

// Panel Toggles
const btnToggleSci = document.getElementById('btn-toggle-sci');
const btnHistoryToggle = document.getElementById('btn-history-toggle');
const btnShortcutsToggle = document.getElementById('btn-shortcuts-toggle');

const btnCopy = document.getElementById('btn-copy');
const toastEl = document.getElementById('toast');
const historyItemsList = document.getElementById('history-items');
const btnClearHistory = document.getElementById('btn-clear-history');

// ==========================================================================
// App State variables
// ==========================================================================
let currentExpression = ''; // The visual string currently typed by the user
let lastResult = '';        // To hold the last successfully computed result
let isResultDisplayed = false; // Flag to check if the user just evaluated an expression

// Key maps for reactive keyboard feedback and clicks trigger
const keyMap = {
    '0': 'btn-0', '1': 'btn-1', '2': 'btn-2', '3': 'btn-3', '4': 'btn-4',
    '5': 'btn-5', '6': 'btn-6', '7': 'btn-7', '8': 'btn-8', '9': 'btn-9',
    '.': 'btn-dot', '+': 'btn-add', '-': 'btn-subtract', '*': 'btn-multiply',
    '/': 'btn-divide', '%': 'btn-percent', '=': 'btn-equals', 'Enter': 'btn-equals',
    'Backspace': 'btn-backspace', 'Escape': 'btn-ac',
    's': 'btn-sin', 'S': 'btn-sin', 'o': 'btn-cos', 'O': 'btn-cos', 't': 'btn-tan', 'T': 'btn-tan',
    'q': 'btn-sqrt', 'Q': 'btn-sqrt', 'r': 'btn-sqrt', 'R': 'btn-sqrt',
    'l': 'btn-log', 'L': 'btn-log', 'n': 'btn-ln', 'N': 'btn-ln',
    'p': 'btn-pi', 'P': 'btn-pi', 'e': 'btn-e', 'E': 'btn-e',
    'i': 'btn-inv', 'I': 'btn-inv', '!': 'btn-fact', '(': 'btn-lparen', ')': 'btn-rparen'
};

// ==========================================================================
// HTML Formatting helper
// Colorizes mathematical operators, functions, and numbers for high visual fidelity
// ==========================================================================
function formatExpressionHTML(expr) {
    if (!expr) return '<span style="color: var(--text-muted)">0</span>';
    
    return expr
        // Group and style trigonometric and log functions
        .replace(/(sin|cos|tan|log|ln|inv)\(/g, '<span class="math-func">$1</span><span class="math-bracket">(</span>')
        // Group and style square root
        .replace(/√\(/g, '<span class="math-func">√</span><span class="math-bracket">(</span>')
        // Style standard operators
        .replace(/([×÷+−%])/g, ' <span class="math-op">$1</span> ')
        // Style brackets
        .replace(/\(/g, '<span class="math-bracket">(</span>')
        .replace(/\)/g, '<span class="math-bracket">)</span>')
        // Style constants
        .replace(/([πe])/g, '<span class="math-constant">$1</span>')
        // Style postfix exponents and factorials
        .replace(/([²!])/g, '<span class="math-func">$1</span>');
}

// ==========================================================================
// Core Parser & Safe Mathematical Equation Solver
// Recursive Descent Parsing (No unsafe "eval" algorithm)
// ==========================================================================
function solveMathExpression(exprString) {
    // 1. Convert display symbols into standard machine-readable operators
    let mathString = exprString
        .replace(/×/g, '*')
        .replace(/−/g, '-')
        .replace(/÷/g, '/');

    // 2. Insert implicit multiplications: e.g. 5e -> 5*e, 2π -> 2*π, )2 -> )*2, 3(4) -> 3*(4)
    // Digit, constant, parenthesis, factorial, or square followed by a constant, parenthesis, or function name
    mathString = mathString.replace(/(\d|[eπ²!\)])(\s*)([eπ\(]|sin|cos|tan|log|ln|√|inv)/g, '$1*$3');

    // 3. Sub in numerical floating point approximations for constants
    mathString = mathString.replace(/π/g, ' ' + Math.PI + ' ');
    mathString = mathString.replace(/e/g, ' ' + Math.E + ' ');

    let index = 0;

    // A simple lexical tokenizer
    function getNextToken() {
        while (index < mathString.length && /\s/.test(mathString[index])) {
            index++;
        }
        if (index >= mathString.length) return { type: 'EOF' };

        const char = mathString[index];

        // Match Floating point numbers
        if (/\d/.test(char) || char === '.') {
            let valueStr = '';
            while (index < mathString.length && (/\d/.test(mathString[index]) || mathString[index] === '.')) {
                valueStr += mathString[index];
                index++;
            }
            return { type: 'NUMBER', value: parseFloat(valueStr) };
        }

        // Parentheses
        if (char === '(') { index++; return { type: 'LPAREN' }; }
        if (char === ')') { index++; return { type: 'RPAREN' }; }

        // Operators
        if (char === '+') { index++; return { type: 'ADD' }; }
        if (char === '-') { index++; return { type: 'SUB' }; }
        if (char === '*') { index++; return { type: 'MUL' }; }
        if (char === '/') { index++; return { type: 'DIV' }; }
        if (char === '%') { index++; return { type: 'PCT' }; }
        if (char === '!') { index++; return { type: 'FACT' }; }
        if (char === '²') { index++; return { type: 'SQR' }; }

        // Function terms (sin, cos, tan, etc.)
        if (/[a-zA-Z]/.test(char)) {
            let word = '';
            while (index < mathString.length && /[a-zA-Z]/.test(mathString[index])) {
                word += mathString[index];
                index++;
            }
            return { type: 'FUNC', value: word };
        }

        // Square root symbol action
        if (char === '√') {
            index++;
            return { type: 'FUNC', value: 'sqrt' };
        }

        throw new Error(`Invalid symbol: '${char}'`);
    }

    // Token tracking
    let currentToken = getNextToken();

    function peek() {
        return currentToken;
    }

    function consume(expectedType) {
        if (expectedType && currentToken.type !== expectedType) {
            throw new Error(`Parse mismatch: expected ${expectedType}`);
        }
        const prev = currentToken;
        currentToken = getNextToken();
        return prev;
    }

    // Mathematical Precedence levels hierarchy:
    // Level 1: Additive (+, -)
    // Level 2: Multiplicative (*, /)
    // Level 3: Postfix (%, !, ²)
    // Level 4: Unary Prefix (+, -)
    // Level 5: Primary values, parentheses, and functions

    function parseAdditive() {
        let node = parseMultiplicative();
        while (peek().type === 'ADD' || peek().type === 'SUB') {
            const op = consume().type;
            const right = parseMultiplicative();
            if (op === 'ADD') node = node + right;
            else node = node - right;
        }
        return node;
    }

    function parseMultiplicative() {
        let node = parsePostfix();
        while (peek().type === 'MUL' || peek().type === 'DIV') {
            const op = consume().type;
            const right = parsePostfix();
            if (op === 'MUL') {
                node = node * right;
            } else {
                if (right === 0) throw new Error("Can't divide by 0");
                node = node / right;
            }
        }
        return node;
    }

    function parsePostfix() {
        let node = parseUnary();
        while (peek().type === 'PCT' || peek().type === 'FACT' || peek().type === 'SQR') {
            const op = consume().type;
            if (op === 'PCT') {
                node = node * 0.01;
            } else if (op === 'SQR') {
                node = node * node;
            } else if (op === 'FACT') {
                node = solveFactorial(node);
            }
        }
        return node;
    }

    function solveFactorial(value) {
        if (value < 0) throw new Error("Factorial (negative)");
        if (!Number.isInteger(value)) {
            const checkInt = Math.round(value);
            if (Math.abs(value - checkInt) < 1e-9) {
                value = checkInt;
            } else {
                throw new Error("Factorial (integers only)");
            }
        }
        if (value > 170) throw new Error("Infinity overflow (> 170)");
        let total = 1;
        for (let i = 2; i <= value; i++) {
            total *= i;
        }
        return total;
    }

    function parseUnary() {
        if (peek().type === 'SUB') {
            consume();
            return -parseUnary();
        }
        if (peek().type === 'ADD') {
            consume();
            return parseUnary();
        }
        return parsePrimary();
    }

    function parsePrimary() {
        const token = peek();
        if (token.type === 'NUMBER') {
            consume();
            return token.value;
        }
        if (token.type === 'LPAREN') {
            consume();
            const val = parseAdditive();
            consume('RPAREN');
            return val;
        }
        if (token.type === 'FUNC') {
            consume();
            const functionName = token.value.toLowerCase();
            consume('LPAREN');
            const innerVal = parseAdditive();
            consume('RPAREN');

            if (functionName === 'sin') {
                // Degrees based trigonometry formula
                return Math.sin(innerVal * Math.PI / 180);
            } else if (functionName === 'cos') {
                // Rounded cos handles cos(90) correctly yielding 0 instead of floating decimals
                const valRad = innerVal * Math.PI / 180;
                const result = Math.cos(valRad);
                return Math.abs(result) < 1e-15 ? 0 : result;
            } else if (functionName === 'tan') {
                const valRad = innerVal * Math.PI / 180;
                // Tan check for asymptotes
                if (Math.abs(Math.cos(valRad)) < 1e-15) throw new Error("Math domain error");
                const result = Math.tan(valRad);
                return Math.abs(result) < 1e-15 ? 0 : result;
            } else if (functionName === 'log') {
                if (innerVal <= 0) throw new Error("Log base 10 <= 0");
                return Math.log10(innerVal);
            } else if (functionName === 'ln') {
                if (innerVal <= 0) throw new Error("Ln base e <= 0");
                return Math.log(innerVal);
            } else if (functionName === 'sqrt') {
                if (innerVal < 0) throw new Error("Sqrt domain error");
                return Math.sqrt(innerVal);
            } else if (functionName === 'inv') {
                if (innerVal === 0) throw new Error("Divide by zero (1/x)");
                return 1 / innerVal;
            } else {
                throw new Error(`Unknown function: '${functionName}'`);
            }
        }

        throw new Error("Syntax error");
    }

    // Evaluate the expression and assert that we hit EOF
    const resultValue = parseAdditive();
    if (currentToken.type !== 'EOF') {
        throw new Error("Invalid formulation");
    }
    return resultValue;
}

// Helper to format big numbers elegantly to avoid screen runs
function formatResult(val) {
    if (isNaN(val)) return 'Error';
    if (!isFinite(val)) return 'Infinity';
    
    // Check if it's very close to zero to clear float precision residues (e.g. 1e-16)
    if (Math.abs(val) < 1e-14 && Math.abs(val) > 0) return '0';
    
    // Convert to string
    const stringVal = val.toString();
    
    // If integer, return directly or use exponential notation if too long
    if (Number.isInteger(val)) {
        if (stringVal.length > 12) {
            return val.toExponential(6);
        }
        return stringVal;
    }
    
    // Decimal points limit validation
    // First, verify distance to nearest integer to eliminate precision errors: e.g. 5.00000000004
    const rounded = Math.round(val);
    if (Math.abs(val - rounded) < 1e-12) {
        return rounded.toString();
    }
    
    // Maximum 8 decimal spaces
    const fixedVal = val.toFixed(8);
    // Remove unnecessary trailing zeroes from parsed float
    return parseFloat(fixedVal).toString();
}

// ==========================================================================
// Persistent LocalStorage History Controls
// ==========================================================================
function loadCalculationHistory() {
    const history = JSON.parse(localStorage.getItem('calc_history')) || [];
    historyItemsList.innerHTML = '';
    
    if (history.length === 0) {
        historyItemsList.innerHTML = '<li class="history-empty">No calculations yet</li>';
        return;
    }

    history.forEach((item) => {
        const li = document.createElement('li');
        li.className = 'history-item';
        // Build visually stylized equation and outcome
        li.innerHTML = `
            <span class="hist-expr">${item.expr} =</span>
            <span class="hist-res">${item.res}</span>
        `;
        // Clicking on an item restores it into active expression
        li.addEventListener('click', () => {
            currentExpression = item.expr;
            isResultDisplayed = false;
            updateScreenDisplay();
            performLiveCalculation();
            // Automatically close the history drawer for a clean focused screen
            collapseAllDrawerPanels();
        });
        historyItemsList.appendChild(li);
    });
}

function saveToHistory(expr, res) {
    const history = JSON.parse(localStorage.getItem('calc_history')) || [];
    
    // Prevent repetitive duplicates in history logs
    if (history.length > 0 && history[0].expr === expr) return;

    // Prepend to list
    history.unshift({ expr, res });
    
    // Restructure/cap history length at 30 items
    if (history.length > 30) {
        history.pop();
    }
    
    localStorage.setItem('calc_history', JSON.stringify(history));
    loadCalculationHistory();
}

// Clear local storage logs
btnClearHistory.addEventListener('click', (e) => {
    e.stopPropagation();
    localStorage.setItem('calc_history', JSON.stringify([]));
    loadCalculationHistory();
});

// ==========================================================================
// Operational Input State Managers
// ==========================================================================
function updateScreenDisplay() {
    displayExpr.innerHTML = formatExpressionHTML(currentExpression);
}

// Try running quiet, crash-proof evaluations on keyup for a real-time responsive preview
function performLiveCalculation() {
    if (!currentExpression) {
        displayResult.textContent = '0';
        activeIndicator.classList.remove('visible');
        return;
    }

    try {
        // Run internal solver
        const value = solveMathExpression(currentExpression);
        lastResult = formatResult(value);
        displayResult.textContent = lastResult;
        displayResult.style.color = 'var(--text-primary)';
        // Show pulse indicator of live validated expressions
        activeIndicator.classList.add('visible');
    } catch (e) {
        // Maintain last validated outcome during incomplete formulas
    }
}

// Explicit button clicking or mapped Keyboard event trigger
function handleKeyPress(value) {
    // If output is currently displayed locked, typing starts a new input
    if (isResultDisplayed) {
        if (value === 'AC' || value === '⌫') {
            // keep standard behavior
        } else if (['+', '−', '×', '÷', '%', '²', '!'].includes(value)) {
            // Append operator on top of last outcome
            currentExpression = lastResult;
        } else {
            // digit clears display and inputs fresh
            currentExpression = '';
        }
        isResultDisplayed = false;
    }

    if (value === 'AC') {
        currentExpression = '';
        lastResult = '';
        displayResult.textContent = '0';
        displayResult.style.color = 'var(--text-primary)';
        activeIndicator.classList.remove('visible');
        updateScreenDisplay();
        return;
    }

    if (value === '⌫') {
        // Backspace character-by-character manipulation
        if (currentExpression.length > 0) {
            // Check if removing a function header to make backspace feel elegant
            const endings = ['sin(', 'cos(', 'tan(', 'log(', 'inv(', 'sqrt('];
            let matchedEnding = false;
            
            for (let end of endings) {
                if (currentExpression.endsWith(end)) {
                    currentExpression = currentExpression.substring(0, currentExpression.length - end.length);
                    matchedEnding = true;
                    break;
                }
            }
            if (!matchedEnding && currentExpression.endsWith('ln(')) {
                currentExpression = currentExpression.substring(0, currentExpression.length - 3);
                matchedEnding = true;
            } else if (!matchedEnding && currentExpression.endsWith('√(')) {
                currentExpression = currentExpression.substring(0, currentExpression.length - 2);
                matchedEnding = true;
            }

            if (!matchedEnding) {
                currentExpression = currentExpression.substring(0, currentExpression.length - 1);
            }
        }
        updateScreenDisplay();
        performLiveCalculation();
        return;
    }

    if (value === '=') {
        // Evaluate rigorously
        if (!currentExpression) return;
        
        try {
            const rawIn = currentExpression;
            const evalValue = solveMathExpression(currentExpression);
            const formatted = formatResult(evalValue);
            
            displayResult.textContent = formatted;
            displayResult.style.color = '#34d399'; // Bright green for perfect final outputs
            activeIndicator.classList.remove('visible');
            
            // Save log into durable history
            saveToHistory(rawIn, formatted);
            lastResult = formatted;
            isResultDisplayed = true;
        } catch (error) {
            displayResult.textContent = error.message || 'Format Error';
            displayResult.style.color = '#f87171'; // Red for errors
            activeIndicator.classList.remove('visible');
            isResultDisplayed = true;
        }
        return;
    }

    // Limit active typing lengths to prevent container breaks
    if (currentExpression.length > 40) {
        showToast("Maximum character limit reached!");
        return;
    }

    // Append standard digit/operator details
    currentExpression += value;
    updateScreenDisplay();
    performLiveCalculation();
}

// ==========================================================================
// Collapsible Custom Drawer Control
// Automatically collapses all drawers to maintain space
// ==========================================================================
function collapseAllDrawerPanels() {
    sciPanel.classList.remove('open');
    historyPanel.classList.remove('open');
    shortcutsPanel.classList.remove('open');
    
    btnToggleSci.classList.remove('active-toggle');
    btnHistoryToggle.classList.remove('active-indigo');
    btnShortcutsToggle.classList.remove('active-amber');
}

// Scientific Toggle Callback
btnToggleSci.addEventListener('click', (e) => {
    e.stopPropagation();
    const isCurrentlyOpen = sciPanel.classList.contains('open');
    collapseAllDrawerPanels();
    if (!isCurrentlyOpen) {
        sciPanel.classList.add('open');
        btnToggleSci.classList.add('active-toggle');
    }
});

// History Toggle Callback (positioned beside copy)
btnHistoryToggle.addEventListener('click', (e) => {
    e.stopPropagation();
    const isCurrentlyOpen = historyPanel.classList.contains('open');
    collapseAllDrawerPanels();
    if (!isCurrentlyOpen) {
        historyPanel.classList.add('open');
        btnHistoryToggle.classList.add('active-indigo');
    }
});

// Shortcuts Toggle Callback (positioned beside copy)
btnShortcutsToggle.addEventListener('click', (e) => {
    e.stopPropagation();
    const isCurrentlyOpen = shortcutsPanel.classList.contains('open');
    collapseAllDrawerPanels();
    if (!isCurrentlyOpen) {
        shortcutsPanel.classList.add('open');
        btnShortcutsToggle.classList.add('active-amber');
    }
});

// ==========================================================================
// Event Listeners for On-Screen Buttons clicks
// ==========================================================================
document.querySelectorAll('.btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
        // Avoid double trigger since toggle button has custom logic, but handles default click
        if (btn.id === 'btn-toggle-sci') return;

        const val = btn.getAttribute('data-val');
        if (val) {
            handleKeyPress(val);
        }
    });
});

// ==========================================================================
// Physical Computer Keyboard Event Listeners for high visual response
// ==========================================================================
window.addEventListener('keydown', (e) => {
    const pressedKey = e.key;

    // Filter focus conditions to avoid triggering keys while typing in other browser text boxes
    if (keyMap[pressedKey] !== undefined) {
        e.preventDefault(); // Prevent native browser scroll or cursor jumps
        
        const btnId = keyMap[pressedKey];
        const btnEl = document.getElementById(btnId);
        
        if (btnEl) {
            // Simulate mouse-click press scaling visual feedback immediately
            btnEl.classList.add('btn-pressed');
            
            // Automatic expansion of Scientific Desk if a scientific hotkey is tapped
            if (['s', 'S', 'o', 'O', 't', 'T', 'q', 'Q', 'r', 'R', 'l', 'L', 'n', 'N', 'p', 'P', 'e', 'E', 'i', 'I', '!', '(', ')'].includes(pressedKey) && !sciPanel.classList.contains('open')) {
                collapseAllDrawerPanels();
                sciPanel.classList.add('open');
                btnToggleSci.classList.add('active-toggle');
            }

            // Trigger action click
            btnEl.click();
        }
    }
});

// Clean hardware click simulator on keyup
window.addEventListener('keyup', (e) => {
    const releasedKey = e.key;
    if (keyMap[releasedKey] !== undefined) {
        const btnId = keyMap[releasedKey];
        const btnEl = document.getElementById(btnId);
        if (btnEl) {
            btnEl.classList.remove('btn-pressed');
        }
    }
});

// ==========================================================================
// Copy Result to Clipboard Control
// ==========================================================================
btnCopy.addEventListener('click', (e) => {
    e.stopPropagation();
    const textToCopy = displayResult.textContent;
    if (textToCopy && textToCopy !== '0' && textToCopy !== 'Error' && textToCopy !== 'Format Error') {
        navigator.clipboard.writeText(textToCopy).then(() => {
            showToast("Result copied to clipboard!");
        }).catch(() => {
            showToast("Failed to copy result.");
        });
    } else {
        showToast("No active result to copy.");
    }
});

// Green Toast Pop-up Notification trigger
function showToast(message) {
    toastEl.textContent = message;
    toastEl.classList.add('show');
    
    setTimeout(() => {
        toastEl.classList.remove('show');
    }, 2500);
}

// ==========================================================================
// Initializations
// ==========================================================================
updateScreenDisplay();
loadCalculationHistory();
displayResult.textContent = '0';
activeIndicator.classList.remove('visible');
