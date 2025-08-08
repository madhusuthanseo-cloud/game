class ChessGame {
    constructor() {
        this.board = this.initializeBoard();
        this.currentPlayer = 'white';
        this.selectedSquare = null;
        this.gameHistory = [];
        this.capturedPieces = { white: [], black: [] };
        this.kingPositions = { white: [7, 4], black: [0, 4] };
        this.gameStatus = 'active';
        this.moveCount = 0;
        
        this.pieceSymbols = {
            white: {
                king: '♔', queen: '♕', rook: '♖',
                bishop: '♗', knight: '♘', pawn: '♙'
            },
            black: {
                king: '♚', queen: '♛', rook: '♜',
                bishop: '♝', knight: '♞', pawn: '♟'
            }
        };
        
        this.initializeGame();
    }
    
    initializeBoard() {
        const board = Array(8).fill(null).map(() => Array(8).fill(null));
        
        // Place pawns
        for (let col = 0; col < 8; col++) {
            board[1][col] = { type: 'pawn', color: 'black' };
            board[6][col] = { type: 'pawn', color: 'white' };
        }
        
        // Place other pieces
        const pieceOrder = ['rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook'];
        for (let col = 0; col < 8; col++) {
            board[0][col] = { type: pieceOrder[col], color: 'black' };
            board[7][col] = { type: pieceOrder[col], color: 'white' };
        }
        
        return board;
    }
    
    initializeGame() {
        this.createBoard();
        this.updateDisplay();
        this.attachEventListeners();
    }
    
    createBoard() {
        const boardElement = document.getElementById('chess-board');
        boardElement.innerHTML = '';
        
        for (let row = 0; row < 8; row++) {
            for (let col = 0; col < 8; col++) {
                const square = document.createElement('div');
                square.className = `square ${(row + col) % 2 === 0 ? 'light' : 'dark'}`;
                square.dataset.row = row;
                square.dataset.col = col;
                
                const piece = this.board[row][col];
                if (piece) {
                    square.textContent = this.pieceSymbols[piece.color][piece.type];
                }
                
                square.addEventListener('click', (e) => this.handleSquareClick(e));
                boardElement.appendChild(square);
            }
        }
    }
    
    handleSquareClick(event) {
        const row = parseInt(event.target.dataset.row);
        const col = parseInt(event.target.dataset.col);
        
        if (this.gameStatus !== 'active') return;
        
        if (this.selectedSquare) {
            if (this.selectedSquare.row === row && this.selectedSquare.col === col) {
                // Deselect current square
                this.clearSelection();
                return;
            }
            
            // Try to make a move
            if (this.isValidMove(this.selectedSquare.row, this.selectedSquare.col, row, col)) {
                this.makeMove(this.selectedSquare.row, this.selectedSquare.col, row, col);
                this.clearSelection();
                this.switchPlayer();
                this.updateDisplay();
                this.checkGameStatus();
            } else {
                // Select new piece if it belongs to current player
                const piece = this.board[row][col];
                if (piece && piece.color === this.currentPlayer) {
                    this.selectSquare(row, col);
                } else {
                    this.clearSelection();
                }
            }
        } else {
            // Select a piece
            const piece = this.board[row][col];
            if (piece && piece.color === this.currentPlayer) {
                this.selectSquare(row, col);
            }
        }
    }
    
    selectSquare(row, col) {
        this.clearSelection();
        this.selectedSquare = { row, col };
        
        const square = document.querySelector(`[data-row="${row}"][data-col="${col}"]`);
        square.classList.add('selected');
        
        // Highlight valid moves
        this.highlightValidMoves(row, col);
    }
    
    clearSelection() {
        document.querySelectorAll('.square').forEach(square => {
            square.classList.remove('selected', 'valid-move', 'capture-move');
        });
        this.selectedSquare = null;
    }
    
    highlightValidMoves(row, col) {
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                if (this.isValidMove(row, col, r, c)) {
                    const square = document.querySelector(`[data-row="${r}"][data-col="${c}"]`);
                    if (this.board[r][c]) {
                        square.classList.add('capture-move');
                    } else {
                        square.classList.add('valid-move');
                    }
                }
            }
        }
    }
    
    isValidMove(fromRow, fromCol, toRow, toCol) {
        // Basic bounds check
        if (toRow < 0 || toRow > 7 || toCol < 0 || toCol > 7) return false;
        
        const piece = this.board[fromRow][fromCol];
        if (!piece) return false;
        
        const targetPiece = this.board[toRow][toCol];
        
        // Can't capture own piece
        if (targetPiece && targetPiece.color === piece.color) return false;
        
        // Check piece-specific movement rules
        if (!this.isPieceMovementValid(piece, fromRow, fromCol, toRow, toCol)) return false;
        
        // Check if move would put own king in check
        if (this.wouldMoveExposeKing(fromRow, fromCol, toRow, toCol)) return false;
        
        return true;
    }
    
    isPieceMovementValid(piece, fromRow, fromCol, toRow, toCol) {
        const rowDiff = toRow - fromRow;
        const colDiff = toCol - fromCol;
        const absRowDiff = Math.abs(rowDiff);
        const absColDiff = Math.abs(colDiff);
        
        switch (piece.type) {
            case 'pawn':
                return this.isValidPawnMove(piece, fromRow, fromCol, toRow, toCol);
            case 'rook':
                return (rowDiff === 0 || colDiff === 0) && this.isPathClear(fromRow, fromCol, toRow, toCol);
            case 'bishop':
                return absRowDiff === absColDiff && this.isPathClear(fromRow, fromCol, toRow, toCol);
            case 'queen':
                return (rowDiff === 0 || colDiff === 0 || absRowDiff === absColDiff) && 
                       this.isPathClear(fromRow, fromCol, toRow, toCol);
            case 'knight':
                return (absRowDiff === 2 && absColDiff === 1) || (absRowDiff === 1 && absColDiff === 2);
            case 'king':
                return absRowDiff <= 1 && absColDiff <= 1;
            default:
                return false;
        }
    }
    
    isValidPawnMove(piece, fromRow, fromCol, toRow, toCol) {
        const direction = piece.color === 'white' ? -1 : 1;
        const startRow = piece.color === 'white' ? 6 : 1;
        const rowDiff = toRow - fromRow;
        const colDiff = Math.abs(toCol - fromCol);
        
        // Forward move
        if (colDiff === 0) {
            if (this.board[toRow][toCol]) return false; // Can't move forward to occupied square
            
            if (rowDiff === direction) return true; // One square forward
            if (fromRow === startRow && rowDiff === 2 * direction) return true; // Two squares from start
        }
        
        // Diagonal capture
        if (colDiff === 1 && rowDiff === direction) {
            return this.board[toRow][toCol] && this.board[toRow][toCol].color !== piece.color;
        }
        
        return false;
    }
    
    isPathClear(fromRow, fromCol, toRow, toCol) {
        const rowStep = toRow > fromRow ? 1 : toRow < fromRow ? -1 : 0;
        const colStep = toCol > fromCol ? 1 : toCol < fromCol ? -1 : 0;
        
        let currentRow = fromRow + rowStep;
        let currentCol = fromCol + colStep;
        
        while (currentRow !== toRow || currentCol !== toCol) {
            if (this.board[currentRow][currentCol]) return false;
            currentRow += rowStep;
            currentCol += colStep;
        }
        
        return true;
    }
    
    wouldMoveExposeKing(fromRow, fromCol, toRow, toCol) {
        // Temporarily make the move
        const originalPiece = this.board[toRow][toCol];
        const movingPiece = this.board[fromRow][fromCol];
        
        this.board[toRow][toCol] = movingPiece;
        this.board[fromRow][fromCol] = null;
        
        // Update king position if king moved
        let kingPos = [...this.kingPositions[this.currentPlayer]];
        if (movingPiece.type === 'king') {
            kingPos = [toRow, toCol];
        }
        
        // Check if king is in check
        const inCheck = this.isSquareUnderAttack(kingPos[0], kingPos[1], this.currentPlayer === 'white' ? 'black' : 'white');
        
        // Restore board
        this.board[fromRow][fromCol] = movingPiece;
        this.board[toRow][toCol] = originalPiece;
        
        return inCheck;
    }
    
    isSquareUnderAttack(row, col, byColor) {
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const piece = this.board[r][c];
                if (piece && piece.color === byColor) {
                    if (this.isPieceMovementValid(piece, r, c, row, col)) {
                        return true;
                    }
                }
            }
        }
        return false;
    }
    
    makeMove(fromRow, fromCol, toRow, toCol) {
        const movingPiece = this.board[fromRow][fromCol];
        const capturedPiece = this.board[toRow][toCol];
        
        // Record move in history
        const move = {
            from: [fromRow, fromCol],
            to: [toRow, toCol],
            piece: movingPiece,
            captured: capturedPiece,
            moveNumber: Math.floor(this.moveCount / 2) + 1
        };
        this.gameHistory.push(move);
        
        // Handle captured piece
        if (capturedPiece) {
            this.capturedPieces[this.currentPlayer].push(capturedPiece);
        }
        
        // Make the move
        this.board[toRow][toCol] = movingPiece;
        this.board[fromRow][fromCol] = null;
        
        // Update king position
        if (movingPiece.type === 'king') {
            this.kingPositions[movingPiece.color] = [toRow, toCol];
        }
        
        // Handle pawn promotion
        if (movingPiece.type === 'pawn') {
            const promotionRow = movingPiece.color === 'white' ? 0 : 7;
            if (toRow === promotionRow) {
                this.board[toRow][toCol] = { type: 'queen', color: movingPiece.color };
            }
        }
        
        this.moveCount++;
        this.addMoveToHistory(move);
    }
    
    addMoveToHistory(move) {
        const moveList = document.getElementById('move-list');
        const moveItem = document.createElement('div');
        moveItem.className = 'move-item';
        
        const fromSquare = String.fromCharCode(97 + move.from[1]) + (8 - move.from[0]);
        const toSquare = String.fromCharCode(97 + move.to[1]) + (8 - move.to[0]);
        const pieceSymbol = this.pieceSymbols[move.piece.color][move.piece.type];
        
        moveItem.innerHTML = `
            <span class="move-number">${move.moveNumber}.</span>
            <span>${pieceSymbol} ${fromSquare}-${toSquare}</span>
        `;
        
        moveList.appendChild(moveItem);
        moveList.scrollTop = moveList.scrollHeight;
    }
    
    switchPlayer() {
        this.currentPlayer = this.currentPlayer === 'white' ? 'black' : 'white';
    }
    
    updateDisplay() {
        // Update turn indicator
        document.getElementById('current-turn').textContent = 
            `${this.currentPlayer.charAt(0).toUpperCase() + this.currentPlayer.slice(1)}'s Turn`;
        
        // Update board display
        this.createBoard();
        
        // Update captured pieces
        this.updateCapturedPieces();
        
        // Highlight king if in check
        this.highlightCheck();
    }
    
    updateCapturedPieces() {
        const whiteCaptured = document.getElementById('white-captured');
        const blackCaptured = document.getElementById('black-captured');
        
        whiteCaptured.innerHTML = this.capturedPieces.white
            .map(piece => `<span class="captured-piece">${this.pieceSymbols[piece.color][piece.type]}</span>`)
            .join('');
            
        blackCaptured.innerHTML = this.capturedPieces.black
            .map(piece => `<span class="captured-piece">${this.pieceSymbols[piece.color][piece.type]}</span>`)
            .join('');
    }
    
    highlightCheck() {
        // Remove previous check highlights
        document.querySelectorAll('.in-check').forEach(square => {
            square.classList.remove('in-check');
        });
        
        // Check if current player's king is in check
        const kingPos = this.kingPositions[this.currentPlayer];
        const opponentColor = this.currentPlayer === 'white' ? 'black' : 'white';
        
        if (this.isSquareUnderAttack(kingPos[0], kingPos[1], opponentColor)) {
            const kingSquare = document.querySelector(`[data-row="${kingPos[0]}"][data-col="${kingPos[1]}"]`);
            kingSquare.classList.add('in-check');
        }
    }
    
    checkGameStatus() {
        const kingPos = this.kingPositions[this.currentPlayer];
        const opponentColor = this.currentPlayer === 'white' ? 'black' : 'white';
        const inCheck = this.isSquareUnderAttack(kingPos[0], kingPos[1], opponentColor);
        
        if (inCheck && this.isCheckmate()) {
            this.gameStatus = 'checkmate';
            this.showGameOver(`Checkmate! ${opponentColor.charAt(0).toUpperCase() + opponentColor.slice(1)} wins!`);
        } else if (!inCheck && this.isStalemate()) {
            this.gameStatus = 'stalemate';
            this.showGameOver('Stalemate! It\'s a draw!');
        } else if (inCheck) {
            document.getElementById('game-status').textContent = 'Check!';
        } else {
            document.getElementById('game-status').textContent = 'Game in Progress';
        }
    }
    
    isCheckmate() {
        return !this.hasValidMoves();
    }
    
    isStalemate() {
        return !this.hasValidMoves();
    }
    
    hasValidMoves() {
        for (let row = 0; row < 8; row++) {
            for (let col = 0; col < 8; col++) {
                const piece = this.board[row][col];
                if (piece && piece.color === this.currentPlayer) {
                    for (let toRow = 0; toRow < 8; toRow++) {
                        for (let toCol = 0; toCol < 8; toCol++) {
                            if (this.isValidMove(row, col, toRow, toCol)) {
                                return true;
                            }
                        }
                    }
                }
            }
        }
        return false;
    }
    
    showGameOver(message) {
        const gameOverDiv = document.createElement('div');
        gameOverDiv.className = 'game-over';
        gameOverDiv.innerHTML = `
            <div class="game-over-content">
                <h2>Game Over</h2>
                <p>${message}</p>
                <button class="btn primary" onclick="game.newGame()">Play Again</button>
            </div>
        `;
        document.body.appendChild(gameOverDiv);
    }
    
    newGame() {
        // Remove game over screen
        const gameOverScreen = document.querySelector('.game-over');
        if (gameOverScreen) {
            gameOverScreen.remove();
        }
        
        // Reset game state
        this.board = this.initializeBoard();
        this.currentPlayer = 'white';
        this.selectedSquare = null;
        this.gameHistory = [];
        this.capturedPieces = { white: [], black: [] };
        this.kingPositions = { white: [7, 4], black: [0, 4] };
        this.gameStatus = 'active';
        this.moveCount = 0;
        
        // Clear move history display
        document.getElementById('move-list').innerHTML = '';
        
        // Update display
        this.updateDisplay();
    }
    
    undoMove() {
        if (this.gameHistory.length === 0) return;
        
        const lastMove = this.gameHistory.pop();
        
        // Restore board state
        this.board[lastMove.from[0]][lastMove.from[1]] = lastMove.piece;
        this.board[lastMove.to[0]][lastMove.to[1]] = lastMove.captured;
        
        // Restore king position
        if (lastMove.piece.type === 'king') {
            this.kingPositions[lastMove.piece.color] = lastMove.from;
        }
        
        // Restore captured pieces
        if (lastMove.captured) {
            const capturedArray = this.capturedPieces[this.currentPlayer];
            const index = capturedArray.findIndex(piece => 
                piece.type === lastMove.captured.type && piece.color === lastMove.captured.color
            );
            if (index > -1) {
                capturedArray.splice(index, 1);
            }
        }
        
        // Switch back to previous player
        this.switchPlayer();
        this.moveCount--;
        
        // Remove last move from history display
        const moveList = document.getElementById('move-list');
        if (moveList.lastChild) {
            moveList.removeChild(moveList.lastChild);
        }
        
        this.gameStatus = 'active';
        this.updateDisplay();
    }
    
    attachEventListeners() {
        document.getElementById('new-game-btn').addEventListener('click', () => this.newGame());
        document.getElementById('undo-btn').addEventListener('click', () => this.undoMove());
        document.getElementById('hint-btn').addEventListener('click', () => this.showHint());
    }
    
    showHint() {
        // Simple hint: highlight a random valid move
        const validMoves = [];
        
        for (let row = 0; row < 8; row++) {
            for (let col = 0; col < 8; col++) {
                const piece = this.board[row][col];
                if (piece && piece.color === this.currentPlayer) {
                    for (let toRow = 0; toRow < 8; toRow++) {
                        for (let toCol = 0; toCol < 8; toCol++) {
                            if (this.isValidMove(row, col, toRow, toCol)) {
                                validMoves.push({ from: [row, col], to: [toRow, toCol] });
                            }
                        }
                    }
                }
            }
        }
        
        if (validMoves.length > 0) {
            const randomMove = validMoves[Math.floor(Math.random() * validMoves.length)];
            this.selectSquare(randomMove.from[0], randomMove.from[1]);
            
            setTimeout(() => {
                this.clearSelection();
            }, 3000);
        }
    }
}

// Initialize the game when the page loads
let game;
document.addEventListener('DOMContentLoaded', () => {
    game = new ChessGame();
});
