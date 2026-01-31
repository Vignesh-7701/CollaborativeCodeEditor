import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { SocketService } from '../../services/socket.service';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.css']
})
export class HomeComponent implements OnInit {
  username = '';
  accessCode = '';
  error = '';

  constructor(private socketService: SocketService, private router: Router) { }

  ngOnInit() {
    this.socketService.connect(); // Ensure connected

    this.socketService.onJoinSuccess().subscribe(() => {
      this.router.navigate(['/editor']);
    });

    this.socketService.onError().subscribe((message) => {
      this.error = message;
    });
  }

  login() {
    if (this.username.trim() && this.accessCode.trim()) {
      this.error = '';
      this.socketService.joinRoom(this.username, this.accessCode);
    } else {
      this.error = 'Please enter both name and access code';
    }
  }
}
