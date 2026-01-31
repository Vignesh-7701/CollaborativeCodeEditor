import { Component, ElementRef, OnInit, ViewChild, AfterViewInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { SocketService } from '../../services/socket.service';
import * as monaco from 'monaco-editor';
import { CommonModule } from '@angular/common';

@Component({
    selector: 'app-editor',
    standalone: true,
    imports: [CommonModule],
    templateUrl: './editor.component.html',
    styleUrls: ['./editor.component.css']
})
export class EditorComponent implements AfterViewInit, OnDestroy {
    @ViewChild('editorContainer') editorContainer!: ElementRef;
    editor: any;

    isUpdating = false;
    activeUsers: string[] = [];
    notifications: string[] = [];
    currentUserName: string = '';
    selectedLanguage: string = 'javascript';
    // languages array removed as only JS is supported

    constructor(
        private socketService: SocketService,
        private route: ActivatedRoute,
        private cdr: ChangeDetectorRef
    ) { }

    // onLanguageChange removed


    ngAfterViewInit() {
        this.currentUserName = this.socketService.currentUser;
        // Small delay to ensure layout is settled
        setTimeout(() => {
            this.initEditor();
            this.setupSocketListeners();
        }, 100);
    }

    typingTimeout: any;
    activeUsersList: { name: string, isTyping: boolean }[] = [];

    votingRequest: { requester: string, language: string } | null = null;

    setupSocketListeners() {
        this.socketService.code$.subscribe((code: string) => {
            if (this.editor && code !== this.editor.getValue()) {
                this.isUpdating = true;
                const position = this.editor.getPosition();
                this.editor.setValue(code);
                this.editor.setPosition(position);
                this.isUpdating = false;
            }
        });

        this.socketService.activeUsers$.subscribe((users: any[]) => {
            console.log('Room users updated:', users);
            this.activeUsersList = users.map(u => ({ name: u.name, isTyping: false }));
            this.cdr.detectChanges();
        });

        this.socketService.onTypingStart().subscribe((username: string) => {
            console.log('Typing start:', username);
            const user = this.activeUsersList.find(u => u.name === username);
            if (user) {
                user.isTyping = true;
                this.cdr.detectChanges();
            }
        });

        this.socketService.onTypingEnd().subscribe((username: string) => {
            console.log('Typing end:', username);
            const user = this.activeUsersList.find(u => u.name === username);
            if (user) {
                user.isTyping = false;
                this.cdr.detectChanges();
            }
        });

        this.socketService.onUserJoined().subscribe((name: string) => {
            this.showNotification(`${name} joined the session`);
        });

        this.socketService.onUserLeft().subscribe((name: string) => {
            this.showNotification(`${name} left the session`);
        });

        this.socketService.language$.subscribe((lang: string) => {
            this.selectedLanguage = lang;
            if (this.editor) {
                const model = this.editor.getModel();
                monaco.editor.setModelLanguage(model, lang);
            }
        });

        this.socketService.lineAuthors$.subscribe((authors: string[]) => {
            this.lineAuthors = authors;
        });

        // Voting Listeners
        this.socketService.onLanguageChangeRequest().subscribe(request => {
            console.log('EditorComponent: Received voting request', request);
            this.votingRequest = request;
            this.cdr.detectChanges();
        });

        this.socketService.onLanguageChangeApproved().subscribe(lang => {
            this.votingRequest = null;
            this.showNotification(`Language changed to ${lang}`);
            this.cdr.detectChanges();
        });

        this.socketService.onLanguageChangeRejected().subscribe(data => {
            this.votingRequest = null;
            this.showNotification(`Language change rejected: ${data.reason}`);
            // Revert dropdown if I was the requester (or just generally sync)
            this.selectedLanguage = this.socketService.languageSubject.value;
            this.cdr.detectChanges();
        });
    }

    vote(accepted: boolean) {
        this.socketService.voteLanguageChange(accepted);
        this.votingRequest = null; // Hide modal immediately after voting
    }

    showNotification(message: string) {
        // If it's a blame message, clear previous blame messages to avoid spam
        if (message.includes('written by:') || message.includes('Blame Mode')) {
            this.notifications = this.notifications.filter(n => !n.includes('written by:') && !n.includes('Blame Mode'));
        }

        this.notifications.push(message);
        this.cdr.detectChanges();
        setTimeout(() => {
            const index = this.notifications.indexOf(message);
            if (index > -1) {
                this.notifications.splice(index, 1);
                this.cdr.detectChanges();
            }
        }, 3000);
    }

    // Blame Feature
    showBlame = false;
    lineAuthors: string[] = ['System'];

    toggleBlame() {
        this.showBlame = !this.showBlame;
        this.showNotification(this.showBlame ? 'Blame Mode Enabled' : 'Blame Mode Disabled');

        // Trigger blame for current position immediately when enabling
        if (this.showBlame && this.editor) {
            const position = this.editor.getPosition();
            if (position) {
                this.displayBlameForLine(position.lineNumber);
            }
        }
    }

    displayBlameForLine(lineNumber: number) {
        if (!this.showBlame) return;
        const author = this.lineAuthors[lineNumber - 1] || 'Unknown';
        this.showNotification(`Line ${lineNumber} written by: ${author}`);
    }

    initEditor() {
        let initialValue = this.socketService.codeSubject.value;
        if (!initialValue || initialValue.trim() === '') {
            initialValue = '// Write your JS code here...\n// console.log("Hello World!");';
        }

        // Explicitly set default options for JavaScript
        // Cast to any to bypass strict type checking where properties are marked deprecated or missing in types
        const monacoAny = monaco as any;
        const ts = monacoAny.languages.typescript;
        if (ts) {
            ts.javascriptDefaults.setDiagnosticsOptions({
                noSemanticValidation: false,
                noSyntaxValidation: false
            });

            // Set compiler options to ensure modern JS features are recognized
            // ScriptTarget.ES2020 is normally an enum (7), using the raw enum value or accessing via 'any' 
            ts.javascriptDefaults.setCompilerOptions({
                target: ts.ScriptTarget.ES2020,
                allowNonTsExtensions: true
            });
        }

        this.editor = monaco.editor.create(this.editorContainer.nativeElement, {
            value: initialValue,
            language: 'javascript',
            theme: 'vs',
            automaticLayout: true,
            glyphMargin: true, // Enable glyph margin for blame indicators if needed
            minimap: { enabled: false }
        });

        // Handle Mouse Down for Blame
        this.editor.onMouseDown((e: any) => {
            if (this.showBlame) {
                if (e.target.type === monaco.editor.MouseTargetType.GUTTER_LINE_NUMBERS ||
                    e.target.type === monaco.editor.MouseTargetType.CONTENT_TEXT) {
                    const lineNumber = e.target.position.lineNumber;
                    this.displayBlameForLine(lineNumber);
                }
            }
        });

        // Handle Cursor Position Change for Blame (e.g. keyboard navigation)
        this.editor.onDidChangeCursorPosition((e: any) => {
            if (this.showBlame) {
                this.displayBlameForLine(e.position.lineNumber);
            }
        });

        this.editor.onDidChangeModelContent((e: any) => {
            if (!this.isUpdating) {
                const code = this.editor.getValue();

                // Update line authors based on changes
                e.changes.forEach((change: any) => {
                    const startLine = change.range.startLineNumber;
                    const endLine = change.range.endLineNumber;
                    const text = change.text;
                    const newLines = text.split('\n').length - 1;
                    const linesRemoved = endLine - startLine;

                    // Remove authors for deleted lines
                    if (linesRemoved > 0) {
                        this.lineAuthors.splice(startLine - 1, linesRemoved);
                    }

                    // Insert authors for new lines
                    if (newLines > 0) {
                        const newAuthors = new Array(newLines).fill(this.currentUserName);
                        this.lineAuthors.splice(startLine - 1, 0, ...newAuthors);
                    }

                    // Update the author of the modified line itself (startLine)
                    // If it's a pure deletion of a line, we handled it above.
                    // If it's a modification, we update the author.
                    if (this.lineAuthors[startLine - 1]) {
                        this.lineAuthors[startLine - 1] = this.currentUserName;
                    } else {
                        // Edge case: empty file or new line at end
                        this.lineAuthors[startLine - 1] = this.currentUserName;
                    }
                });

                // Sync with server
                this.socketService.sendMessage(code, this.lineAuthors);

                this.socketService.sendTyping(true);

                if (this.typingTimeout) {
                    clearTimeout(this.typingTimeout);
                }

                this.typingTimeout = setTimeout(() => {
                    this.socketService.sendTyping(false);
                }, 1000);
            }
        });
    }

    ngOnDestroy() {
        if (this.editor) {
            this.editor.dispose();
        }
    }

    exit() {
        this.socketService.disconnect();
        // We need to reload or navigate to home. 
        // Since we disconnected, navigating to home is enough, 
        // but HomeComponent needs to reconnect.
        window.location.href = '/';
    }
}
