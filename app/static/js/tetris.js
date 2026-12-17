class Board {
    constructor(rows, columns, cellSize){
        this.rows = rows;
        this.columns = columns;
        this.cellSize = cellSize;

        this.grid = [];
        for (let row=0; row < this.rows; row++ ){
            this.grid[row] = [];
            for (let col = 0; col < this.columns; col++){
                this.grid[row][col] = 0;
            }
        }
    }

    draw(ctx){
        for (let row = 0; row < this.rows; row++){
            for (let col = 0; col < this.columns; col++){
                const x = col * this.cellSize;
                const y = row * this.cellSize;
                if (this.grid[row][col]===1){
                    ctx.fillStyle = 'blue';
                }
                else{
                    ctx.fillStyle = "#222";
                }
                ctx.fillRect(
                    x,
                    y,
                    this.cellSize,
                    this.cellSize
                );
                ctx.strokeStyle = "#555";
                ctx.strokeRect(
                    x,
                    y,
                    this.cellSize,
                    this.cellSize
                );
            }
        }

    }
    canMove(piece, offsetX, offsetY){
        for (let row = 0; row < piece.shape.length; row++){
            for (let col = 0; col < piece.shape[row].length; col++){
                if (piece.shape[row][col] === 1){
                    const newX = piece.x + col + offsetX;
                    const newY = piece.y + row + offsetY;
                    // check horizontal boundaries
                    if (newX < 0 || newX >= this.columns){
                        return false;
                    }
                    // check bottom boundary
                    if (newY >= this.rows){
                        return false;
                    }
                    // check whether another peice occupies this cell
                    if (newY >= 0 && this.grid[newY][newX]=== 1){
                        return false;
                    }
                }
            }
        }
        return true;
    }
    lockPiece(piece){
        for (let row = 0; row < piece.shape.length; row++){
            for (let col = 0; col < piece.shape[row].length; col++){
                if (piece.shape[row][col] === 1){
                    const boardX = piece.x + col;
                    const boardY = piece.y + row;

                    this.grid[boardY][boardX] = 1;

                }
            }
        }
    }
    clearCompletedRows(){
        const remainingRows = this.grid.filter(
            row => !row.every(cell => cell === 1)
        );
        const clearedRows = this.rows - remainingRows.length;
        this.grid = [
            ...Array.from(
                { length: clearedRows },
                () => Array(this.columns).fill(0)
            ),
            ...remainingRows
        ];
        return clearedRows;
    }
}
class Game { 
    constructor (){
        this.canvas = document.querySelector('.game-board');
        if (!this.canvas) {
            throw new Error('Tetris canvas not found');
        }

        this.ctx = this.canvas.getContext('2d');
        if (!this.ctx) {
            throw new Error('Canvas 2D context is not available');
        }

        this.board = new Board(20, 10, 30);
        this.score = 0;
        this.lines = 0;
        this.level = 1;
        this.scoreElement = document.getElementById("score");
        this.linesElement = document.getElementById("lines");
        this.levelElement = document.getElementById("level");
        this.shapes = [

            {
                name: "I",
                colour: "cyan",
                shape: [
                    [1, 1, 1, 1]
                ]
            },

            {
                name: "O",
                colour: "yellow",
                shape: [
                    [1, 1],
                    [1, 1]
                ]
            },

            {
                name: "T",
                colour: "purple",
                shape: [
                    [0, 1, 0],
                    [1, 1, 1]
                ]
            },

            {
                name: "S",
                colour: "green",
                shape: [
                    [0, 1, 1],
                    [1, 1, 0]
                ]
            },

            {
                name: "Z",
                colour: "red",
                shape: [
                    [1, 1, 0],
                    [0, 1, 1]
                ]
            },

            {
                name: "J",
                colour: "blue",
                shape: [
                    [1, 0, 0],
                    [1, 1, 1]
                ]
            },

            {
                name: "L",
                colour: "orange",
                shape: [
                    [0, 0, 1],
                    [1, 1, 1]
                ]
            }

        ];

        this.piece = this.createRandomPiece();
        document.addEventListener("keydown", (event) => {
            this.handleKeyPress(event);
        });

    }

    createRandomPiece(){
        const selectedShape = this.shapes[
            Math.floor(Math.random() * this.shapes.length)
        ];


        return new Piece(
            selectedShape.shape,
            selectedShape.colour,
            Math.floor(
                (this.board.columns - selectedShape.shape[0].length)/2
            ),
            0
        );
    }
    start(){
        this.draw();

        // Move the piece every 500 milliseconds
        this.gameInterval = setInterval(() => {
            this.update();
        }, 500);
    }
    update(){
        //check whether the piece can move down
        if (this.board.canMove(
            this.piece,
            0,
            1
        )){
            // Move the piece down
            this.piece.moveDown();

        }
        else {
            // Piece has landed add it to the baord
            this.board.lockPiece(this.piece);
            const clearedRows = this.board.clearCompletedRows();
            this.updateScore(clearedRows);

            // Generate the next piece
            this.piece = this.createRandomPiece();

            // Check whether the new piece can spawn
            if (!this.board.canMove(
                this.piece,
                0,
                0
            )){
                clearInterval(this.gameInterval);
                console.log("Game Over");
                return;
            }
        }

        // Redraw everything
        this.draw();

    }
    updateScore(clearedRows){
        const pointsByRows = [0, 100, 300, 500, 800];
        this.score += pointsByRows[clearedRows] * this.level;
        this.lines += clearedRows;
        this.level = Math.floor(this.lines / 10) + 1;
        this.scoreElement.textContent = this.score;
        this.linesElement.textContent = this.lines;
        this.levelElement.textContent = this.level;
    }
    draw(){
        this.board.draw(this.ctx);
        this.piece.draw(
            this.ctx,
            this.board.cellSize
        );
    }
    handleKeyPress(event){
        if (["ArrowLeft", "ArrowRight", "ArrowUp"].includes(event.key)){
            event.preventDefault();
        }
        if (event.key === "ArrowLeft"){
            event.preventDefault();
            if (this.board.canMove(this.piece, -1,0)){
                this.piece.moveLeft();
            }
        }
        else if(event.key === "ArrowRight"){
            event.preventDefault();
            if (this.board.canMove(this.piece, 1,0)){
                this.piece.moveRight();
            }
        }
        else if(event.key === "ArrowDown"){
            event.preventDefault();
            if (this.board.canMove(this.piece, 0,1)){
                this.piece.moveDown();
            }
        }
        else if (event.key === "ArrowUp"){

            const rotatedPiece = {
                ...this.piece,
                shape: this.piece.getRotatedShape()
            };

            if (this.board.canMove(rotatedPiece, 0, 0)){
                this.piece.rotate();
            }

        }
        this.draw();
    }
}

class Piece {
    constructor(shape, colour, x, y){
        this.shape = shape;
        this.colour = colour;
        this.x = x;
        this.y = y;

    }
    draw(ctx, cellSize){
        for(let row = 0; row<this.shape.length; row++){
            for(let col = 0; col<this.shape[row].length; col++){
                if(this.shape[row][col]===1){
                    const pixelX = (this.x + col) * cellSize;
                    const pixelY = (this.y + row) * cellSize;
                    ctx.fillStyle = this.colour;
                    ctx.fillRect(
                        pixelX,
                        pixelY,
                        cellSize,
                        cellSize
                    );
                    ctx.strokeStyle = "#ffffff";
                    ctx.strokeRect(
                        pixelX,
                        pixelY,
                        cellSize,
                        cellSize
                    );
                }
            }
        }
    }
    moveLeft(){
        this.x--;
    }

    moveRight(){
        this.x++;
    }
    moveDown(){
        this.y++;
    }
    getRotatedShape(){

        const rows = this.shape.length;
        const columns = this.shape[0].length;

        const rotated = [];

        for (let col = 0; col < columns; col++){

            rotated[col] = [];

            for (let row = rows - 1; row >= 0; row--){

                rotated[col].push(this.shape[row][col]);

            }
        }

        return rotated;
    }

    rotate(){
            this.shape = this.getRotatedShape();
    }

}
const game = new Game();
game.start();

