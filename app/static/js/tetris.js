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
        const squareShape = [
            [1,1],
            [1,1]
        ];
        // create a piece
        this.piece = new Piece(
            squareShape,
            "yellow",
            4,
            0
        );

    }
    start(){
        this.board.draw(this.ctx);
        this.piece.draw(
            this.ctx,
            this.board.cellSize
        );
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
}
const game = new Game();
game.start();