export type UiIconName =
  | 'play'
  | 'pause'
  | 'prev'
  | 'next'
  | 'restart'
  | 'heart'
  | 'heartFill'
  | 'globe'
  | 'sun'
  | 'moon'
  | 'search'
  | 'close'
  | 'back'
  | 'chevronRight'
  | 'chevronDown'
  | 'info'
  | 'book'
  | 'settings'
  | 'library'
  | 'list'
  | 'grid'
  | 'sortArrows'
  | 'bars'
  | 'minus'
  | 'plus'
  | 'video'
  | 'repeat'
  | 'repeatOne'
  | 'shuffle'
  | 'metronome'
  | 'vocal'
  | 'volume'
  | 'volumeMute'
  | 'waterfall'
  | 'sheet'
  | 'rotateScreen'
  | 'camera'
  | 'check'
  | 'trash'
  | 'upload'
  | 'download'
  | 'refresh'
  | 'filter'
  | 'warning'
  | 'musicNote'
  | 'tuning'
  | 'target'
  | 'dice'
  | 'midi';

@Component
export struct UiIcon {
  @Prop @Watch('onPropsChanged') iconName: UiIconName = 'play';
  @Prop @Watch('onPropsChanged') iconSize: number = 16;
  @Prop @Watch('onPropsChanged') iconColor: string = '#F6F2E9';
  @Prop @Watch('onPropsChanged') strokeWidth: number = 1.9;

  private settings: RenderingContextSettings = new RenderingContextSettings(true);
  private ctx: CanvasRenderingContext2D = new CanvasRenderingContext2D(this.settings);
  private canvasWidth: number = 16;
  private canvasHeight: number = 16;

  private onPropsChanged(): void {
    this.redraw();
  }

  private redraw(): void {
    const w = this.canvasWidth;
    const h = this.canvasHeight;
    if (w <= 0 || h <= 0) {
      return;
    }
    const c = this.ctx;
    c.clearRect(0, 0, w, h);
    c.save();
    c.scale(w / 24.0, h / 24.0);
    c.strokeStyle = this.iconColor;
    c.fillStyle = this.iconColor;
    c.lineWidth = this.strokeWidth;
    c.lineCap = 'round';
    c.lineJoin = 'round';

    switch (this.iconName) {
      case 'play':
        c.beginPath();
        c.moveTo(7, 4.5);
        c.lineTo(19.5, 12);
        c.lineTo(7, 19.5);
        c.closePath();
        c.fill();
        break;
      case 'pause':
        c.fillRect(6.5, 4.5, 4, 15);
        c.fillRect(13.5, 4.5, 4, 15);
        break;
      case 'prev':
        c.fillRect(5.2, 5, 2.5, 14);
        c.beginPath();
        c.moveTo(19, 5.2);
        c.lineTo(9, 12);
        c.lineTo(19, 18.8);
        c.closePath();
        c.fill();
        break;
      case 'next':
        c.beginPath();
        c.moveTo(5, 5.2);
        c.lineTo(15, 12);
        c.lineTo(5, 18.8);
        c.closePath();
        c.fill();
        c.fillRect(16.3, 5, 2.5, 14);
        break;
      case 'restart':
        c.beginPath();
        c.arc(12, 12, 7.2, Math.PI * 0.65, Math.PI * 2.22, false);
        c.stroke();
        c.beginPath();
        c.moveTo(6, 5.8);
        c.lineTo(6.3, 10.6);
        c.lineTo(11, 9.7);
        c.stroke();
        break;
      case 'heart':
        this.drawHeartPath(c);
        c.stroke();
        break;
      case 'heartFill':
        this.drawHeartPath(c);
        c.fill();
        break;
      case 'globe':
        c.beginPath();
        c.arc(12, 12, 8.8, 0, Math.PI * 2);
        c.stroke();
        c.beginPath();
        c.ellipse(12, 12, 4, 8.8, 0, 0, Math.PI * 2);
        c.stroke();
        c.beginPath();
        c.moveTo(3.4, 9.2);
        c.lineTo(20.6, 9.2);
        c.moveTo(3.4, 14.8);
        c.lineTo(20.6, 14.8);
        c.stroke();
        break;
      case 'sun':
        c.beginPath();
        c.arc(12, 12, 4.2, 0, Math.PI * 2);
        c.fill();
        for (let i = 0; i < 8; i++) {
          const ang = (i * Math.PI) / 4;
          c.beginPath();
          c.moveTo(12 + Math.cos(ang) * 6.8, 12 + Math.sin(ang) * 6.8);
          c.lineTo(12 + Math.cos(ang) * 9.5, 12 + Math.sin(ang) * 9.5);
          c.stroke();
        }
        break;
      case 'moon':
        c.beginPath();
        c.arc(12.2, 12.2, 7.6, Math.PI * 0.25, Math.PI * 1.68, false);
        c.quadraticCurveTo(11.6, 11.2, 17.5, 17.6);
        c.closePath();
        c.fill();
        break;
      case 'search':
        c.beginPath();
        c.arc(10.8, 10.8, 6.2, 0, Math.PI * 2);
        c.stroke();
        c.beginPath();
        c.moveTo(15.4, 15.4);
        c.lineTo(20, 20);
        c.stroke();
        break;
      case 'close':
        c.beginPath();
        c.moveTo(6.2, 6.2);
        c.lineTo(17.8, 17.8);
        c.moveTo(17.8, 6.2);
        c.lineTo(6.2, 17.8);
        c.stroke();
        break;
      case 'back':
        c.beginPath();
        c.moveTo(15, 5.5);
        c.lineTo(8.5, 12);
        c.lineTo(15, 18.5);
        c.stroke();
        break;
      case 'chevronRight':
        c.beginPath();
        c.moveTo(9, 5.5);
        c.lineTo(15.5, 12);
        c.lineTo(9, 18.5);
        c.stroke();
        break;
      case 'chevronDown':
        c.beginPath();
        c.moveTo(5.5, 9);
        c.lineTo(12, 15.5);
        c.lineTo(18.5, 9);
        c.stroke();
        break;
      case 'info':
        c.beginPath();
        c.arc(12, 12, 8.8, 0, Math.PI * 2);
        c.stroke();
        c.beginPath();
        c.arc(12, 8.1, 1.1, 0, Math.PI * 2);
        c.fill();
        c.beginPath();
        c.moveTo(12, 11.4);
        c.lineTo(12, 16.6);
        c.stroke();
        break;
      case 'book':
        c.beginPath();
        c.moveTo(6.5, 4.2);
        c.lineTo(18.5, 4.2);
        c.lineTo(18.5, 19.2);
        c.lineTo(6.8, 19.2);
        c.quadraticCurveTo(5, 19.2, 5, 17.5);
        c.lineTo(5, 6);
        c.quadraticCurveTo(5, 4.2, 6.5, 4.2);
        c.stroke();
        c.beginPath();
        c.moveTo(5.2, 16.4);
        c.lineTo(18.5, 16.4);
        c.moveTo(8.5, 4.2);
        c.lineTo(8.5, 16.4);
        c.stroke();
        break;
      case 'grid':
        c.strokeRect(4.5, 4.5, 6.2, 6.2);
        c.strokeRect(13.3, 4.5, 6.2, 6.2);
        c.strokeRect(4.5, 13.3, 6.2, 6.2);
        c.strokeRect(13.3, 13.3, 6.2, 6.2);
        break;
      case 'sortArrows':
        c.beginPath();
        c.moveTo(8, 18.5);
        c.lineTo(8, 5.5);
        c.moveTo(4.8, 8.8);
        c.lineTo(8, 5.5);
        c.lineTo(11.2, 8.8);
        c.moveTo(16, 5.5);
        c.lineTo(16, 18.5);
        c.moveTo(12.8, 15.2);
        c.lineTo(16, 18.5);
        c.lineTo(19.2, 15.2);
        c.stroke();
        break;
      case 'bars':
        c.fillRect(4.5, 12.5, 3.6, 7);
        c.fillRect(10.2, 8.5, 3.6, 11);
        c.fillRect(15.9, 4.5, 3.6, 15);
        break;
      case 'minus':
        c.beginPath();
        c.moveTo(5.5, 12);
        c.lineTo(18.5, 12);
        c.stroke();
        break;
      case 'plus':
        c.beginPath();
        c.moveTo(5.5, 12);
        c.lineTo(18.5, 12);
        c.moveTo(12, 5.5);
        c.lineTo(12, 18.5);
        c.stroke();
        break;
      case 'video':
        c.strokeRect(3.2, 7.2, 12.4, 9.6);
        c.beginPath();
        c.moveTo(15.6, 10.2);
        c.lineTo(20.8, 7.4);
        c.lineTo(20.8, 16.6);
        c.lineTo(15.6, 13.8);
        c.closePath();
        c.stroke();
        break;
      case 'settings':
        c.beginPath();
        c.arc(12, 12, 3.2, 0, Math.PI * 2);
        c.stroke();
        c.beginPath();
        c.arc(12, 12, 6.8, 0, Math.PI * 2);
        c.stroke();
        for (let i = 0; i < 8; i++) {
          const ang = (i * Math.PI) / 4;
          c.beginPath();
          c.moveTo(12 + Math.cos(ang) * 6.8, 12 + Math.sin(ang) * 6.8);
          c.lineTo(12 + Math.cos(ang) * 9.5, 12 + Math.sin(ang) * 9.5);
          c.stroke();
        }
        break;
      case 'library':
        c.strokeRect(4.5, 5.5, 4, 13.5);
        c.strokeRect(10, 4.5, 4, 14.5);
        c.beginPath();
        c.moveTo(16, 6.2);
        c.lineTo(19.6, 18.8);
        c.moveTo(16, 6.2);
        c.lineTo(18.2, 5.5);
        c.stroke();
        break;
      case 'list':
        c.beginPath();
        c.moveTo(8, 7);
        c.lineTo(19.5, 7);
        c.moveTo(8, 12);
        c.lineTo(19.5, 12);
        c.moveTo(8, 17);
        c.lineTo(19.5, 17);
        c.stroke();
        c.beginPath();
        c.arc(4.8, 7, 1.1, 0, Math.PI * 2);
        c.arc(4.8, 12, 1.1, 0, Math.PI * 2);
        c.arc(4.8, 17, 1.1, 0, Math.PI * 2);
        c.fill();
        break;
      case 'repeat':
        c.beginPath();
        c.moveTo(5, 9.5);
        c.lineTo(5, 8.2);
        c.quadraticCurveTo(5, 6.5, 7, 6.5);
        c.lineTo(18.5, 6.5);
        c.moveTo(15.8, 4.2);
        c.lineTo(18.8, 6.5);
        c.lineTo(15.8, 8.8);
        c.moveTo(19, 14.5);
        c.lineTo(19, 15.8);
        c.quadraticCurveTo(19, 17.5, 17, 17.5);
        c.lineTo(5.5, 17.5);
        c.moveTo(8.2, 15.2);
        c.lineTo(5.2, 17.5);
        c.lineTo(8.2, 19.8);
        c.stroke();
        break;
      case 'repeatOne':
        c.beginPath();
        c.moveTo(5, 9.5);
        c.lineTo(5, 8.2);
        c.quadraticCurveTo(5, 6.5, 7, 6.5);
        c.lineTo(18.5, 6.5);
        c.moveTo(15.8, 4.2);
        c.lineTo(18.8, 6.5);
        c.lineTo(15.8, 8.8);
        c.moveTo(19, 14.5);
        c.lineTo(19, 15.8);
        c.quadraticCurveTo(19, 17.5, 17, 17.5);
        c.lineTo(5.5, 17.5);
        c.moveTo(8.2, 15.2);
        c.lineTo(5.2, 17.5);
        c.lineTo(8.2, 19.8);
        c.stroke();
        c.beginPath();
        c.moveTo(11, 10.2);
        c.lineTo(12.4, 9.2);
        c.lineTo(12.4, 14.8);
        c.stroke();
        break;
      case 'shuffle':
        c.beginPath();
        c.moveTo(4, 7.2);
        c.lineTo(8.2, 7.2);
        c.lineTo(15.6, 16.8);
        c.lineTo(20, 16.8);
        c.moveTo(4, 16.8);
        c.lineTo(8.2, 16.8);
        c.lineTo(10.8, 13.5);
        c.moveTo(13.2, 10.5);
        c.lineTo(15.6, 7.2);
        c.lineTo(20, 7.2);
        c.moveTo(17.6, 5);
        c.lineTo(20, 7.2);
        c.lineTo(17.6, 9.4);
        c.moveTo(17.6, 14.6);
        c.lineTo(20, 16.8);
        c.lineTo(17.6, 19);
        c.stroke();
        break;
      case 'metronome':
        c.beginPath();
        c.moveTo(6.5, 19.5);
        c.lineTo(10.2, 4.5);
        c.lineTo(13.8, 4.5);
        c.lineTo(17.5, 19.5);
        c.closePath();
        c.stroke();
        c.beginPath();
        c.moveTo(12, 16.5);
        c.lineTo(16.6, 8);
        c.stroke();
        break;
      case 'vocal':
        c.strokeRect(9.2, 4.2, 5.6, 9.4);
        c.beginPath();
        c.arc(12, 11.4, 5.4, 0, Math.PI, false);
        c.moveTo(12, 16.8);
        c.lineTo(12, 20);
        c.moveTo(8.8, 20);
        c.lineTo(15.2, 20);
        c.stroke();
        break;
      case 'volume':
        c.beginPath();
        c.moveTo(4.5, 9.5);
        c.lineTo(8.5, 9.5);
        c.lineTo(13.2, 5.5);
        c.lineTo(13.2, 18.5);
        c.lineTo(8.5, 14.5);
        c.lineTo(4.5, 14.5);
        c.closePath();
        c.fill();
        c.beginPath();
        c.arc(13.8, 12, 3.2, -0.75, 0.75, false);
        c.stroke();
        c.beginPath();
        c.arc(13.8, 12, 6, -0.72, 0.72, false);
        c.stroke();
        break;
      case 'volumeMute':
        c.beginPath();
        c.moveTo(4.5, 9.5);
        c.lineTo(8.5, 9.5);
        c.lineTo(13.2, 5.5);
        c.lineTo(13.2, 18.5);
        c.lineTo(8.5, 14.5);
        c.lineTo(4.5, 14.5);
        c.closePath();
        c.fill();
        c.beginPath();
        c.moveTo(16, 9.4);
        c.lineTo(20.6, 14.6);
        c.moveTo(20.6, 9.4);
        c.lineTo(16, 14.6);
        c.stroke();
        break;
      case 'waterfall':
        c.fillRect(4.5, 4.5, 3, 10.5);
        c.fillRect(10.5, 7, 3, 12.5);
        c.fillRect(16.5, 4.5, 3, 8.5);
        break;
      case 'sheet':
        c.beginPath();
        c.moveTo(4.5, 7);
        c.lineTo(19.5, 7);
        c.moveTo(4.5, 10.5);
        c.lineTo(19.5, 10.5);
        c.moveTo(4.5, 14);
        c.lineTo(19.5, 14);
        c.moveTo(4.5, 17.5);
        c.lineTo(19.5, 17.5);
        c.stroke();
        c.beginPath();
        c.arc(10.5, 14, 2, 0, Math.PI * 2);
        c.fill();
        c.beginPath();
        c.moveTo(12.2, 14);
        c.lineTo(12.2, 6);
        c.stroke();
        break;
      case 'rotateScreen': // [2] Player orientation control
        c.strokeRect(4, 7, 16, 10);
        c.beginPath();
        c.moveTo(6, 4);
        c.lineTo(15, 4);
        c.lineTo(13, 2);
        c.moveTo(18, 20);
        c.lineTo(9, 20);
        c.lineTo(11, 22);
        c.stroke();
        break;
      case 'camera':
        c.strokeRect(4, 7.2, 16, 11.4);
        c.beginPath();
        c.moveTo(8.2, 7.2);
        c.lineTo(9.8, 4.8);
        c.lineTo(14.2, 4.8);
        c.lineTo(15.8, 7.2);
        c.stroke();
        c.beginPath();
        c.arc(12, 12.9, 3.2, 0, Math.PI * 2);
        c.stroke();
        break;
      case 'check':
        c.beginPath();
        c.moveTo(5.2, 12.6);
        c.lineTo(10, 17.4);
        c.lineTo(19, 7.2);
        c.stroke();
        break;
      case 'trash':
        c.beginPath();
        c.moveTo(5, 7);
        c.lineTo(19, 7);
        c.moveTo(9.2, 7);
        c.lineTo(9.2, 4.8);
        c.lineTo(14.8, 4.8);
        c.lineTo(14.8, 7);
        c.moveTo(6.8, 7);
        c.lineTo(7.6, 19.2);
        c.lineTo(16.4, 19.2);
        c.lineTo(17.2, 7);
        c.stroke();
        break;
      case 'upload':
        c.beginPath();
        c.moveTo(12, 16);
        c.lineTo(12, 5.2);
        c.moveTo(7.6, 9.4);
        c.lineTo(12, 5);
        c.lineTo(16.4, 9.4);
        c.moveTo(5, 19);
        c.lineTo(19, 19);
        c.stroke();
        break;
      case 'download':
        c.beginPath();
        c.moveTo(12, 5);
        c.lineTo(12, 15.8);
        c.moveTo(7.6, 11.6);
        c.lineTo(12, 16);
        c.lineTo(16.4, 11.6);
        c.moveTo(5, 19);
        c.lineTo(19, 19);
        c.stroke();
        break;
      case 'refresh':
        c.beginPath();
        c.arc(12, 12, 7.2, -0.3, Math.PI * 1.55, false);
        c.stroke();
        c.beginPath();
        c.moveTo(16.2, 4.5);
        c.lineTo(18.8, 8.2);
        c.lineTo(14.5, 9.5);
        c.stroke();
        break;
      case 'filter':
        c.beginPath();
        c.moveTo(4.5, 6);
        c.lineTo(19.5, 6);
        c.lineTo(14, 12.6);
        c.lineTo(14, 18.8);
        c.lineTo(10, 16.8);
        c.lineTo(10, 12.6);
        c.closePath();
        c.stroke();
        break;
      case 'warning':
        c.beginPath();
        c.moveTo(12, 4.2);
        c.lineTo(20.4, 19);
        c.lineTo(3.6, 19);
        c.closePath();
        c.stroke();
        c.beginPath();
        c.moveTo(12, 10);
        c.lineTo(12, 14.2);
        c.stroke();
        c.beginPath();
        c.arc(12, 16.8, 1, 0, Math.PI * 2);
        c.fill();
        break;
      case 'musicNote':
        c.beginPath();
        c.arc(8.5, 17, 2.6, 0, Math.PI * 2);
        c.arc(16.5, 15.5, 2.6, 0, Math.PI * 2);
        c.fill();
        c.beginPath();
        c.moveTo(10.8, 16.5);
        c.lineTo(10.8, 6.2);
        c.lineTo(18.8, 4.8);
        c.lineTo(18.8, 15);
        c.stroke();
        break;
      case 'tuning':
        c.beginPath();
        c.moveTo(8.5, 4.5);
        c.lineTo(8.5, 10.5);
        c.arc(12, 10.5, 3.5, Math.PI, 0, true);
        c.lineTo(15.5, 4.5);
        c.moveTo(12, 14);
        c.lineTo(12, 19.6);
        c.stroke();
        break;
      case 'target':
        c.beginPath();
        c.arc(12, 12, 7.2, 0, Math.PI * 2);
        c.stroke();
        c.beginPath();
        c.arc(12, 12, 2.2, 0, Math.PI * 2);
        c.fill();
        c.beginPath();
        c.moveTo(12, 2.5);
        c.lineTo(12, 6);
        c.moveTo(12, 18);
        c.lineTo(12, 21.5);
        c.moveTo(2.5, 12);
        c.lineTo(6, 12);
        c.moveTo(18, 12);
        c.lineTo(21.5, 12);
        c.stroke();
        break;
      case 'dice':
        c.strokeRect(4.5, 4.5, 15, 15);
        c.beginPath();
        c.arc(8.5, 8.5, 1.15, 0, Math.PI * 2);
        c.arc(15.5, 8.5, 1.15, 0, Math.PI * 2);
        c.arc(12, 12, 1.15, 0, Math.PI * 2);
        c.arc(8.5, 15.5, 1.15, 0, Math.PI * 2);
        c.arc(15.5, 15.5, 1.15, 0, Math.PI * 2);
        c.fill();
        break;
      case 'midi':
        c.strokeRect(4, 5.5, 16, 13);
        c.beginPath();
        c.moveTo(9, 5.5);
        c.lineTo(9, 18.5);
        c.moveTo(14.5, 5.5);
        c.lineTo(14.5, 18.5);
        c.stroke();
        c.fillRect(7.4, 5.5, 2.2, 7.6);
        c.fillRect(13.2, 5.5, 2.2, 7.6);
        break;
    }

    c.restore();
  }

  private drawHeartPath(c: CanvasRenderingContext2D): void {
    c.beginPath();
    c.moveTo(12, 19.6);
    c.bezierCurveTo(10.5, 18.4, 4.2, 13.8, 4.2, 8.8);
    c.bezierCurveTo(4.2, 6, 6.4, 4.2, 8.8, 4.2);
    c.bezierCurveTo(10.3, 4.2, 11.4, 4.9, 12, 6.1);
    c.bezierCurveTo(12.6, 4.9, 13.7, 4.2, 15.2, 4.2);
    c.bezierCurveTo(17.6, 4.2, 19.8, 6, 19.8, 8.8);
    c.bezierCurveTo(19.8, 13.8, 13.5, 18.4, 12, 19.6);
    c.closePath();
  }

  build() {
    Canvas(this.ctx)
      .width(this.iconSize)
      .height(this.iconSize)
      .onReady(() => {
        this.canvasWidth = this.iconSize;
        this.canvasHeight = this.iconSize;
        this.redraw();
      })
      .onAreaChange((_oldArea, newArea) => {
        this.canvasWidth = Number(newArea.width);
        this.canvasHeight = Number(newArea.height);
        this.redraw();
      })
  }
}
